using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tricon.Api.Data;

namespace Tricon.Api.Controllers;

/// <summary>
/// Health check endpoint. Reports whether the application is running and whether
/// the database is reachable. No secrets are exposed.
/// </summary>
[ApiController]
[Route("api")]
public class HealthController(AppDbContext db) : ControllerBase
{
    // GET /api/healthz
    [HttpGet("healthz")]
    public async Task<IActionResult> Healthz()
    {
        var dbReachable = false;
        string dbError = string.Empty;

        try
        {
            // A simple, fast query to verify the database can be reached.
            await db.Database.CanConnectAsync();
            dbReachable = true;
        }
        catch (Exception ex)
        {
            dbError = ex.Message;
        }

        var status = dbReachable ? "healthy" : "degraded";

        return Ok(new
        {
            status,
            database = dbReachable ? "reachable" : "unreachable",
            databaseError = string.IsNullOrEmpty(dbError) ? null : dbError,
            timestamp = DateTime.UtcNow.ToString("o"),
        });
    }
}
