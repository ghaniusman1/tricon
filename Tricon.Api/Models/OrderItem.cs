using System.ComponentModel.DataAnnotations;

namespace Tricon.Api.Models;

public class OrderItem
{
    public int Id { get; set; }

    public int OrderId { get; set; }
    public Order? Order { get; set; }

    public int ProductId { get; set; }
    public Product? Product { get; set; }

    [MaxLength(50)] public string Size  { get; set; } = string.Empty;
    [MaxLength(50)] public string Color { get; set; } = string.Empty;

    public int Qty { get; set; }

    /// <summary>Price at time of purchase — never re-read from the product later.</summary>
    public decimal UnitPrice { get; set; }
}
