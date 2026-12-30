using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace Tricon.Api.Models;

public class WishlistItem
{
    public int Id { get; set; }

    [Required]
    public string UserId { get; set; } = string.Empty;

    public AppUser? User { get; set; }

    [Required]
    public int ProductId { get; set; }

    public Product? Product { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
