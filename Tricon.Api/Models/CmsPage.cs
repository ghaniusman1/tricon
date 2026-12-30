using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class CmsPage
{
    public int Id { get; set; }
    [Required, MaxLength(200)]
    public string Slug { get; set; } = string.Empty;
    [Required, MaxLength(200)]
    public string Title { get; set; } = string.Empty;
    [MaxLength(500)]
    public string MetaDescription { get; set; } = string.Empty;
    // JSON array of content blocks: {type, props}
    public string ContentJson { get; set; } = "[]";
    public bool IsPublished { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
