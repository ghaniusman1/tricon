using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

/// <summary>
/// Application settings management. Public can read settings; only Admin can write.
/// </summary>
[ApiController]
[Route("api/settings")]
public class SettingsController(
    AppDbContext db,
    IWebHostEnvironment env,
    AuditService audit) : ControllerBase
{
    private static bool IsSensitiveKey(string key)
    {
        var k = key.ToLowerInvariant();
        return k.Contains("secret") || k.Contains("password") || k.Contains("apikey") || k.Contains("api_key") || k.Contains("private");
    }

    // GET /api/settings — read all public settings (filters sensitive keys for non-admins)
    [HttpGet]
    public async Task<IActionResult> GetAllSettings()
    {
        var isAdmin = User.IsInRole("Admin");
        var query = db.AppSettings.AsNoTracking().OrderBy(s => s.Key);
        var list = await query.ToListAsync();
        var dict = list
            .Where(s => isAdmin || !IsSensitiveKey(s.Key))
            .ToDictionary(s => s.Key, s => s.Value);
        return Ok(dict);
    }

    // GET /api/settings/{key} — read a single setting (public, sensitive keys require Admin)
    [HttpGet("{key}")]
    public async Task<IActionResult> GetSetting(string key)
    {
        if (IsSensitiveKey(key) && !User.IsInRole("Admin"))
            return Forbid();

        var setting = await db.AppSettings.FirstOrDefaultAsync(s => s.Key == key);
        if (setting is null) return NotFound(new { message = $"Setting '{key}' not found." });
        return Ok(new { key = setting.Key, value = setting.Value, type = setting.ValueType });
    }

    // PUT /api/settings — bulk update settings (admin only)
    [HttpPut]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateSettings([FromBody] Dictionary<string, string> updates)
    {
        if (updates is null || updates.Count == 0)
            return BadRequest(new { message = "No settings provided." });

        var validKey = new Regex(@"^[a-z][a-z0-9._-]*$");
        var keys = updates.Keys.ToList();

        foreach (var kv in updates)
        {
            if (string.IsNullOrWhiteSpace(kv.Key) || !validKey.IsMatch(kv.Key))
                return BadRequest(new { message = $"Invalid setting key '{kv.Key}'. Use lowercase letters, digits, dots, dashes, and underscores only." });

            if (kv.Value is not null && kv.Value.Length > 4000)
                return BadRequest(new { message = $"Setting '{kv.Key}' value exceeds 4000 characters." });
        }

        var settings = await db.AppSettings.Where(s => keys.Contains(s.Key)).ToListAsync();

        foreach (var kv in updates)
        {
            var setting = settings.FirstOrDefault(s => s.Key == kv.Key);
            if (setting is null)
            {
                // Create new setting if it doesn't exist
                db.AppSettings.Add(new AppSetting
                {
                    Key = kv.Key,
                    Value = kv.Value ?? "",
                    ValueType = "string",
                    Description = "",
                    UpdatedAt = DateTime.UtcNow
                });
            }
            else
            {
                setting.Value = kv.Value ?? "";
                setting.UpdatedAt = DateTime.UtcNow;
            }
        }

        await db.SaveChangesAsync();
        return Ok(new { message = $"{updates.Count} setting(s) updated." });
    }

    // PUT /api/settings/{key} — update a single setting (admin only)
    [HttpPut("{key}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateSetting(string key, [FromBody] UpdateSettingRequest req)
    {
        var setting = await db.AppSettings.FirstOrDefaultAsync(s => s.Key == key);
        if (setting is null)
        {
            db.AppSettings.Add(new AppSetting
            {
                Key = key,
                Value = req.Value,
                ValueType = req.ValueType ?? "string",
                Description = req.Description ?? "",
                UpdatedAt = DateTime.UtcNow
            });
        }
        else
        {
            setting.Value = req.Value;
            if (req.ValueType is not null) setting.ValueType = req.ValueType;
            if (req.Description is not null) setting.Description = req.Description;
            setting.UpdatedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync();
        return Ok(new { message = $"Setting '{key}' updated." });
    }

    // GET /api/settings/server-config — Admin-only view of appsettings.json Stripe/Email/Frontend config
    [HttpGet("server-config")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetServerConfig()
    {
        var path = Path.Combine(env.ContentRootPath, "appsettings.json");
        if (!System.IO.File.Exists(path))
            return NotFound(new { message = "appsettings.json not found." });

        var json = await System.IO.File.ReadAllTextAsync(path);
        var root = JsonNode.Parse(json)?.AsObject() ?? new JsonObject();

        var stripe = root["Stripe"]?.AsObject();
        var email = root["Email"]?.AsObject();
        var frontend = root["Frontend"]?.AsObject();

        static string Mask(string? v)
        {
            if (string.IsNullOrWhiteSpace(v)) return "";
            if (v.Length <= 8) return "••••••••";
            return v[..4] + "••••" + v[^4..];
        }

        return Ok(new
        {
            stripePublishableKey = stripe?["PublishableKey"]?.GetValue<string>() ?? "",
            stripeSecretKey = Mask(stripe?["SecretKey"]?.GetValue<string>()),
            stripeWebhookSecret = Mask(stripe?["WebhookSecret"]?.GetValue<string>()),
            hasStripeSecretKey = !string.IsNullOrWhiteSpace(stripe?["SecretKey"]?.GetValue<string>()),
            hasStripeWebhookSecret = !string.IsNullOrWhiteSpace(stripe?["WebhookSecret"]?.GetValue<string>()),
            frontendUrl = frontend?["Url"]?.GetValue<string>() ?? "http://localhost:5173",
            emailProvider = email?["Provider"]?.GetValue<string>() ?? "Resend",
            resendApiKey = Mask(email?["ResendApiKey"]?.GetValue<string>()),
            hasResendApiKey = !string.IsNullOrWhiteSpace(email?["ResendApiKey"]?.GetValue<string>()),
            resendFromEmail = email?["ResendFromEmail"]?.GetValue<string>() ?? "",
            resendFromName = email?["ResendFromName"]?.GetValue<string>() ?? "Tricon",
            smtpHost = email?["SmtpHost"]?.GetValue<string>() ?? "",
            smtpPort = email?["SmtpPort"]?.GetValue<int?>() ?? 587,
            smtpUserName = email?["SmtpUserName"]?.GetValue<string>() ?? "",
            smtpPassword = Mask(email?["SmtpPassword"]?.GetValue<string>()),
            hasSmtpPassword = !string.IsNullOrWhiteSpace(email?["SmtpPassword"]?.GetValue<string>()),
            smtpUseStartTls = email?["SmtpUseStartTls"]?.GetValue<bool?>() ?? true,
            smtpUseSsl = email?["SmtpUseSsl"]?.GetValue<bool?>() ?? false,
        });
    }

    // PUT /api/settings/server-config — Admin-only update of appsettings.json on disk
    [HttpPut("server-config")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> UpdateServerConfig([FromBody] ServerConfigWriteRequest req)
    {
        var path = Path.Combine(env.ContentRootPath, "appsettings.json");
        if (!System.IO.File.Exists(path))
            return NotFound(new { message = "appsettings.json not found." });

        var json = await System.IO.File.ReadAllTextAsync(path);
        var root = JsonNode.Parse(json)?.AsObject() ?? new JsonObject();

        var stripe = root["Stripe"]?.AsObject() ?? new JsonObject();
        root["Stripe"] = stripe;
        if (req.StripePublishableKey is not null) stripe["PublishableKey"] = req.StripePublishableKey.Trim();
        if (!IsMaskedOrNull(req.StripeSecretKey)) stripe["SecretKey"] = req.StripeSecretKey!.Trim();
        if (!IsMaskedOrNull(req.StripeWebhookSecret)) stripe["WebhookSecret"] = req.StripeWebhookSecret!.Trim();

        var frontend = root["Frontend"]?.AsObject() ?? new JsonObject();
        root["Frontend"] = frontend;
        if (req.FrontendUrl is not null) frontend["Url"] = req.FrontendUrl.Trim();

        var email = root["Email"]?.AsObject() ?? new JsonObject();
        root["Email"] = email;
        if (req.EmailProvider is not null) email["Provider"] = req.EmailProvider.Trim();
        if (!IsMaskedOrNull(req.ResendApiKey)) email["ResendApiKey"] = req.ResendApiKey!.Trim();
        if (req.ResendFromEmail is not null) email["ResendFromEmail"] = req.ResendFromEmail.Trim();
        if (req.ResendFromName is not null) email["ResendFromName"] = req.ResendFromName.Trim();
        if (req.SmtpHost is not null) email["SmtpHost"] = req.SmtpHost.Trim();
        if (req.SmtpPort.HasValue && req.SmtpPort.Value > 0) email["SmtpPort"] = req.SmtpPort.Value;
        if (req.SmtpUserName is not null) email["SmtpUserName"] = req.SmtpUserName.Trim();
        if (!IsMaskedOrNull(req.SmtpPassword)) email["SmtpPassword"] = req.SmtpPassword!;
        if (req.SmtpUseStartTls.HasValue) email["SmtpUseStartTls"] = req.SmtpUseStartTls.Value;
        if (req.SmtpUseSsl.HasValue) email["SmtpUseSsl"] = req.SmtpUseSsl.Value;
        if (req.FrontendUrl is not null) email["FrontendUrl"] = req.FrontendUrl.Trim();

        var outJson = root.ToJsonString(new JsonSerializerOptions { WriteIndented = true });
        await System.IO.File.WriteAllTextAsync(path, outJson);

        await audit.LogAsync("ServerConfigUpdated", "AppSettings", "appsettings.json", "Settings",
            "Updated server Stripe/Email/Frontend configuration in appsettings.json.");

        return Ok(new { message = "appsettings.json updated on disk." });
    }

    private static bool IsMaskedOrNull(string? v) =>
        v is null || v.Contains("••••");
}

public record UpdateSettingRequest(string Value, string? ValueType = null, string? Description = null);

public record ServerConfigWriteRequest(
    string? StripePublishableKey,
    string? StripeSecretKey,
    string? StripeWebhookSecret,
    string? FrontendUrl,
    string? EmailProvider,
    string? ResendApiKey,
    string? ResendFromEmail,
    string? ResendFromName,
    string? SmtpHost,
    int? SmtpPort,
    string? SmtpUserName,
    string? SmtpPassword,
    bool? SmtpUseStartTls,
    bool? SmtpUseSsl
);
