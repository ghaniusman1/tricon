using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Tricon.Api.Data;
using Tricon.Api.Models;

namespace Tricon.Api.Services;

public class TokenService(IConfiguration config, AppDbContext? db = null)
{
    public string CreateToken(AppUser user, IList<string> roles)
    {
        var jwtConfig = config.GetSection("Jwt");
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(jwtConfig["Key"]!));

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub,   user.Id),
            new(JwtRegisteredClaimNames.Email, user.Email!),
            new(JwtRegisteredClaimNames.Name,  user.FullName),
            new(JwtRegisteredClaimNames.Jti,   Guid.NewGuid().ToString()),
        };

        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));

        int timeoutMinutes = 60; // Default 1-hour session timeout
        if (int.TryParse(jwtConfig["ExpiryMinutes"], out var cfgMin) && cfgMin > 0)
            timeoutMinutes = cfgMin;

        try
        {
            var settingVal = db?.AppSettings
                .AsNoTracking()
                .Where(s => s.Key == "auth.session_timeout_minutes")
                .Select(s => s.Value)
                .FirstOrDefault();

            if (int.TryParse(settingVal, out var dbMin) && dbMin > 0)
                timeoutMinutes = Math.Clamp(dbMin, 5, 43200);
        }
        catch
        {
            // Fall back to default 60 minutes if settings table is unavailable
        }

        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer:   jwtConfig["Issuer"],
            audience: jwtConfig["Audience"],
            claims:   claims,
            expires:  DateTime.UtcNow.AddMinutes(timeoutMinutes),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
