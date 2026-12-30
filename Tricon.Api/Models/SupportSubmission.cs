using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class SupportSubmission
{
    public int Id { get; set; }

    /// <summary>dispute | contact | seller_application</summary>
    [Required, MaxLength(40)]
    public string Type { get; set; } = "contact";

    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(60)]
    public string? OrderRef { get; set; }

    [MaxLength(150)]
    public string? Reason { get; set; }

    [MaxLength(2000)]
    public string Message { get; set; } = string.Empty;

    /// <summary>Open | InReview | Resolved | Closed</summary>
    [MaxLength(40)]
    public string Status { get; set; } = "Open";

    [MaxLength(1000)]
    public string? AdminNotes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
