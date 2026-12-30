using System.Security.Claims;
using System.Text.Json;
using Tricon.Api.Data;
using Tricon.Api.Models;

namespace Tricon.Api.Services;

/// <summary>
/// Centralized audit logging service. Records immutable activity events with
/// before/after snapshots while redacting sensitive fields.
/// </summary>
public class AuditService(AppDbContext db, IHttpContextAccessor httpContextAccessor)
{
    private static readonly HashSet<string> SensitiveKeys = new(StringComparer.OrdinalIgnoreCase)
    {
        "password", "passwordHash", "securityStamp", "concurrencyStamp",
        "token", "tokenHash", "secret", "apiKey", "cardNumber", "cvv"
    };

    public (string? UserId, string ActorName, string ActorRole, string Source, string? RequestId) GetActor()
    {
        var ctx = httpContextAccessor.HttpContext;
        if (ctx is null)
            return (null, "System", "System", "System", null);

        var user = ctx.User;
        if (user?.Identity?.IsAuthenticated != true)
            return (null, "Guest", "Guest", "API", ctx.TraceIdentifier);

        var userId = user.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? user.FindFirstValue("sub");
        var name = user.FindFirstValue(ClaimTypes.Email)
                   ?? user.FindFirstValue(ClaimTypes.Name)
                   ?? userId
                   ?? "Unknown";
        var role = user.IsInRole("Admin") ? "Admin" : "Customer";
        var source = role == "Admin" ? "Admin" : "Customer";

        return (userId, name, role, source, ctx.TraceIdentifier);
    }

    public async Task LogAsync(
        string actionType,
        string entityType,
        string? entityId,
        string module,
        string description,
        object? previousValues = null,
        object? newValues = null,
        IEnumerable<string>? changedFields = null)
    {
        var (userId, actorName, actorRole, source, requestId) = GetActor();

        var entry = new AuditLog
        {
            UserId = userId,
            ActorName = actorName,
            ActorRole = actorRole,
            ActionType = actionType,
            EntityType = entityType,
            EntityId = entityId,
            Module = module,
            Description = description.Length > 500 ? description[..500] : description,
            PreviousValuesJson = previousValues is null ? null : SanitizeAndSerialize(previousValues),
            NewValuesJson = newValues is null ? null : SanitizeAndSerialize(newValues),
            ChangedFieldsJson = changedFields is null ? null : JsonSerializer.Serialize(changedFields),
            Source = source,
            RequestId = requestId,
            Timestamp = DateTime.UtcNow,
        };

        db.AuditLogs.Add(entry);
        await db.SaveChangesAsync();
    }

    public async Task LogOrderTimelineAsync(
        int orderId,
        string eventType,
        string description,
        string? previousValue = null,
        string? newValue = null,
        bool isInternal = false)
    {
        var (_, actorName, _, _, _) = GetActor();

        db.OrderTimelineEvents.Add(new OrderTimelineEvent
        {
            OrderId = orderId,
            EventType = eventType,
            PreviousValue = previousValue,
            NewValue = newValue,
            Description = description,
            PerformedBy = actorName,
            IsInternal = isInternal,
            CreatedAt = DateTime.UtcNow,
        });
        await db.SaveChangesAsync();
    }

    public async Task LogStockMovementAsync(
        int productId,
        int previousQty,
        int newQty,
        string movementType,
        string? reason = null,
        int? referenceOrderId = null)
    {
        var (_, actorName, _, _, _) = GetActor();

        db.StockMovements.Add(new StockMovement
        {
            ProductId = productId,
            PreviousQty = previousQty,
            QtyChange = newQty - previousQty,
            NewQty = newQty,
            MovementType = movementType,
            ReferenceOrderId = referenceOrderId,
            PerformedBy = actorName,
            Reason = reason,
            CreatedAt = DateTime.UtcNow,
        });
        await db.SaveChangesAsync();
    }

    private static string SanitizeAndSerialize(object obj)
    {
        var json = JsonSerializer.Serialize(obj);
        try
        {
            var dict = JsonSerializer.Deserialize<Dictionary<string, object?>>(json);
            if (dict is null) return json;
            foreach (var key in dict.Keys.ToList())
            {
                if (SensitiveKeys.Contains(key))
                    dict[key] = "[REDACTED]";
            }
            return JsonSerializer.Serialize(dict);
        }
        catch
        {
            return json;
        }
    }
}
