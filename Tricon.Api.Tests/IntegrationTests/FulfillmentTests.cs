using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Moq;
using Tricon.Api.Controllers;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;
using Xunit;

namespace Tricon.Api.Tests.IntegrationTests;

public class FulfillmentTests : SqliteTestBase
{
    [Fact]
    public async Task Create_and_update_shipment_syncs_order_and_timeline()
    {
        var order = new Order
        {
            CustomerName = "Jane Doe",
            CustomerEmail = "jane@example.com",
            ShippingAddress = "123 Main St, Austin, TX 78701, United States",
            Total = 49.99m,
            Status = "Processing",
            FulfillmentStatus = "Processing",
        };
        Db.Orders.Add(order);
        await Db.SaveChangesAsync();

        var emailMock = new Mock<IEmailService>();
        emailMock
            .Setup(e => e.SendAsync(It.IsAny<EmailMessage>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(EmailResult.Ok());

        var audit = new AuditService(Db, new Microsoft.AspNetCore.Http.HttpContextAccessor());
        var config = new ConfigurationBuilder().Build();
        var ctrl = new FulfillmentController(Db, emailMock.Object, config, audit);

        var createRes = await ctrl.CreateShipment(order.Id, new FulfillmentController.CreateShipmentRequest(
            "UPS", "Ground", "1Z999AA101", "Shipped", 2.5m, "10x8x4", 5.99m, DateTime.UtcNow, DateTime.UtcNow.AddDays(3), "Packed", true
        )) as OkObjectResult;
        Assert.NotNull(createRes);
        var shipment = Assert.IsType<Shipment>(createRes.Value);
        Assert.Equal("UPS", shipment.Carrier);
        Assert.True(shipment.CustomerNotified);

        await Db.Entry(order).ReloadAsync();
        Assert.Equal("Shipped", order.Status);
        Assert.Equal("Shipped", order.FulfillmentStatus);
        Assert.Equal("1Z999AA101", order.TrackingNumber);

        // Update shipment to Delivered
        var updRes = await ctrl.UpdateShipment(shipment.Id, new FulfillmentController.UpdateShipmentRequest("Delivered", null, null)) as OkObjectResult;
        Assert.NotNull(updRes);
        await Db.Entry(order).ReloadAsync();
        Assert.Equal("Delivered", order.Status);
        Assert.Equal("Delivered", order.FulfillmentStatus);
        Assert.NotNull(order.DeliveredAt);
    }
}
