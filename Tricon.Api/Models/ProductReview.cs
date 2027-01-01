using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace Tricon.Api.Models;

public class ProductReview
{
    public int Id { get; set; }

    public int ProductId { get; set; }

    /// <summary>Authenticated customer who wrote the review.</summary>
    public string? UserId { get; set; }

    /// <summary>Masked display name shown publicly, e.g. "A***n".</summary>
    [Required, MaxLength(60)]
    public string DisplayName { get; set; } = string.Empty;

    /// <summary>1 – 5.</summary>
    public int Rating { get; set; }

    [Required, MaxLength(1000)]
    public string Body { get; set; } = string.Empty;

    [MaxLength(500)]
    public string ImageUrl { get; set; } = string.Empty;

    public bool IsApproved { get; set; } = false;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
