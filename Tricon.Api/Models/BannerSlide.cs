using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

/// <summary>A single hero banner slide shown on the home page.</summary>
public class BannerSlide
{
    public int Id { get; set; }

    /// <summary>CSS background value, e.g. "linear-gradient(120deg,#ff4d2e,#ff9a3c)"</summary>
    [Required]
    public string Background { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(300)]
    public string Subtitle { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string CtaLabel { get; set; } = string.Empty;

    [Required, MaxLength(200)]
    public string CtaUrl { get; set; } = string.Empty;

    /// <summary>Display order (lower = first).</summary>
    public int SortOrder { get; set; }

    public bool IsActive { get; set; } = true;
}
