using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class AppSetting
{
    public int Id { get; set; }

    [Required, MaxLength(100)]
    public string Key { get; set; } = string.Empty;

    [Required]
    public string Value { get; set; } = string.Empty;

    [MaxLength(50)]
    public string ValueType { get; set; } = "string"; // string, number, boolean, color, url

    [MaxLength(200)]
    public string Description { get; set; } = string.Empty;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
