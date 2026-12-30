using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class Menu
{
    public int Id { get; set; }
    [Required, MaxLength(50)]
    public string Location { get; set; } = string.Empty; // header, footer
    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;
    // JSON array of {label,url,sortOrder,children:[...]}
    public string ItemsJson { get; set; } = "[]";
    public bool IsActive { get; set; } = true;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
