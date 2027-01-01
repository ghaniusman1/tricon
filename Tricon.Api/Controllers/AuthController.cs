using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Tricon.Api.DTOs;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;

namespace Tricon.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(
    UserManager<AppUser>  userManager,
    SignInManager<AppUser> signInManager,
    TokenService          tokenService,
    IPasswordResetService passwordResetService,
    IServiceScopeFactory  scopeFactory,
    ILogger<AuthController> logger) : ControllerBase
{
    // POST /api/auth/register
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest req)
    {
        if (await userManager.FindByEmailAsync(req.Email) is not null)
            return BadRequest(new { message = "Email already registered." });

        var user = new AppUser
        {
            UserName  = req.Email,
            Email     = req.Email,
            FullName  = req.Name,
        };

        var result = await userManager.CreateAsync(user, req.Password);
        if (!result.Succeeded)
            return BadRequest(new { message = result.Errors.First().Description });

        await userManager.AddToRoleAsync(user, "Customer");

        var roles = await userManager.GetRolesAsync(user);
        var token = tokenService.CreateToken(user, roles);

        _ = Task.Run(() => SendWelcomeAsync(user));

        return Ok(new AuthResponse(token, user.FullName, user.Email!, roles.First()));
    }

    // POST /api/auth/login
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest req)
    {
        var user = await userManager.FindByEmailAsync(req.Email);
        if (user is null)
            return Unauthorized(new { message = "Invalid email or password." });

        var result = await signInManager.CheckPasswordSignInAsync(user, req.Password, lockoutOnFailure: true);
        if (!result.Succeeded)
        {
            if (result.IsLockedOut)
                return Unauthorized(new { message = "Account locked out. Try again later." });
            return Unauthorized(new { message = "Invalid email or password." });
        }

        var roles = await userManager.GetRolesAsync(user);
        var token = tokenService.CreateToken(user, roles);

        return Ok(new AuthResponse(token, user.FullName, user.Email!, roles.FirstOrDefault() ?? "Customer"));
    }

    // GET /api/auth/me  — returns the current user's info (requires auth)
    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> Me()
    {
        var user = await userManager.FindByIdAsync(
            User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub)?.Value
            ?? "");

        if (user is null) return Unauthorized();

        var roles = await userManager.GetRolesAsync(user);
        return Ok(new AuthResponse("", user.FullName, user.Email!, roles.FirstOrDefault() ?? "Customer"));
    }

    // PUT /api/auth/profile — update current user's profile
    [HttpPut("profile")]
    [Authorize]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Name is required." });

        var userId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                     ?? User.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub)?.Value
                     ?? "";
        var user = await userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized();

        user.FullName = req.Name.Trim();
        var res = await userManager.UpdateAsync(user);
        if (!res.Succeeded) return BadRequest(new { message = res.Errors.First().Description });

        var roles = await userManager.GetRolesAsync(user);
        return Ok(new AuthResponse("", user.FullName, user.Email!, roles.FirstOrDefault() ?? "Customer"));
    }

    // POST /api/auth/change-password — change current user's password
    [HttpPost("change-password")]
    [Authorize]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.CurrentPassword) || string.IsNullOrWhiteSpace(req.NewPassword) || req.NewPassword.Length < 6)
            return BadRequest(new { message = "Current password and a new password (min 6 chars) are required." });

        var userId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                     ?? User.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub)?.Value
                     ?? "";
        var user = await userManager.FindByIdAsync(userId);
        if (user is null) return Unauthorized();

        var res = await userManager.ChangePasswordAsync(user, req.CurrentPassword, req.NewPassword);
        if (!res.Succeeded) return BadRequest(new { message = res.Errors.First().Description });

        return Ok(new { message = "Password updated successfully." });
    }

    public record UpdateProfileRequest(string Name);
    public record ChangePasswordRequest(string CurrentPassword, string NewPassword);

    // POST /api/auth/social
    [HttpPost("social")]
    public IActionResult Social(SocialLoginRequest req)
    {
        return BadRequest(new
        {
            message = $"Social login via {req.Provider} requires server-side token validation. " +
                      "Configure Google/Facebook credentials in appsettings and implement token verification."
        });
    }

    // POST /api/auth/forgot-password
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest req, CancellationToken cancellationToken)
    {
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString();
        var result = await passwordResetService.RequestResetAsync(req.Email, ip, cancellationToken);
        if (result.RateLimited)
        {
            Response.Headers["Retry-After"] = result.RetryAfterSeconds.ToString();
            return StatusCode(429, new { message = "Too many password reset requests. Please try again later." });
        }

        return Ok(new { message = "If an account with that email exists, we have sent password reset instructions." });
    }

    // POST /api/auth/reset-password
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest req, CancellationToken cancellationToken)
    {
        var result = await passwordResetService.ResetPasswordAsync(req.Token, req.NewPassword, cancellationToken);
        if (result.Success)
        {
            return Ok(new { message = "Your password has been reset. You can now sign in." });
        }

        var message = result.Error switch
        {
            PasswordResetError.Expired => "This reset link has expired. Please request a new one.",
            PasswordResetError.TokenUsed => "This reset link has already been used.",
            PasswordResetError.WeakPassword => "Password does not meet the requirements: " + string.Join(" ", result.Errors),
            _ => "This reset link is invalid or has expired.",
        };
        return BadRequest(new { message });
    }

    private async Task SendWelcomeAsync(AppUser user)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var email = scope.ServiceProvider.GetRequiredService<IEmailService>();
            var template = EmailTemplates.Welcome(user.FullName);
            var result = await email.SendAsync(new EmailMessage([user.Email!], template.Subject, template.Html, template.Text));
            if (!result.Success)
            {
                var l = scope.ServiceProvider.GetRequiredService<ILogger<AuthController>>();
                l.LogWarning("Welcome email delivery failed. Code={Code} UserHash={UserHash}", result.ErrorCode, Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(user.Id)))[..12]);
            }
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Welcome email task failed.");
        }
    }
}