using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.DTOs;

public record RegisterRequest(
    [Required, MinLength(2)] string Name,
    [Required, EmailAddress]  string Email,
    [Required, MinLength(6)]  string Password
);

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required]               string Password
);

public record AuthResponse(
    string Token,
    string Name,
    string Email,
    string Role
);

public record ForgotPasswordRequest(
    [Required, EmailAddress] string Email
);

public record ResetPasswordRequest(
    [Required] string Token,
    [Required] string NewPassword
);

public record SocialLoginRequest(
    [Required] string Provider,  // "google" | "facebook"
    [Required] string IdToken    // ID token from the provider's client SDK
);
