using System.Net;
using System.Text;

namespace Tricon.Api.Email;

public sealed record EmailTemplate(string Subject, string Html, string Text);

public static class EmailTemplates
{
    private const string Brand = "Tricon";
    private const string Primary = "#ff4d2e";
    private const string Dark = "#1a1a22";
    private const string Muted = "#6b7280";
    private const string Bg = "#f6f6f9";

    public static EmailTemplate PasswordReset(string resetUrl, DateTime expiresAtUtc, string? userName = null)
    {
        var safeName = string.IsNullOrWhiteSpace(userName) ? "there" : WebUtility.HtmlEncode(userName.Trim());
        var minutes = Math.Max(1, (int)Math.Ceiling((expiresAtUtc - DateTime.UtcNow).TotalMinutes));
        var expiresText = $"This link expires in {minutes} minute{(minutes == 1 ? "" : "s")}.";
        var subject = $"Reset your {Brand} password";

        var html = $@"<!DOCTYPE html>
<html lang=""en"">
<head>
<meta charset=""utf-8"" />
<meta name=""viewport"" content=""width=device-width,initial-scale=1"" />
<title>{subject}</title>
</head>
<body style=""margin:0;padding:0;background:{Bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:{Dark};-webkit-text-size-adjust:100%;"">
  <span style=""display:none;opacity:0;color:transparent;height:0;width:0;overflow:hidden;"">Reset your {Brand} password.</span>
  <table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""background:{Bg};padding:24px 12px;"">
    <tr><td align=""center"">
      <table role=""presentation"" width=""600"" cellpadding=""0"" cellspacing=""0"" style=""max-width:600px;width:100%;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.08);"">
        <tr><td style=""padding:28px 32px 8px;text-align:center;"">
          <div style=""font-size:1.7rem;font-weight:800;letter-spacing:-.02em;color:{Dark};"">{Brand}<span style=""color:{Primary};"">.</span></div>
        </td></tr>
        <tr><td style=""padding:8px 32px 0;"">
          <h1 style=""margin:0 0 10px;font-size:1.35rem;line-height:1.25;color:{Dark};"">Reset your password</h1>
          <p style=""margin:0 0 18px;font-size:.95rem;line-height:1.6;color:{Muted};"">Hi {safeName}, we received a request to reset the password for your {Brand} account. Click the button below to choose a new password.</p>
        </td></tr>
        <tr><td align=""center"" style=""padding:0 32px 22px;"">
          <a href=""{WebUtility.HtmlEncode(resetUrl)}"" style=""display:block;max-width:320px;margin:0 auto;padding:13px 22px;border-radius:12px;background:{Primary};color:#fff;text-decoration:none;font-weight:700;font-size:.95rem;text-align:center;"">Reset my password</a>
        </td></tr>
        <tr><td style=""padding:0 32px 22px;"">
          <p style=""margin:0 0 8px;font-size:.85rem;line-height:1.6;color:{Muted};"">{expiresText} If you did not request this, you can ignore this email and your password will stay the same.</p>
          <p style=""margin:0;font-size:.78rem;line-height:1.5;color:{Muted};word-break:break-all;"">If the button does not work, copy and paste this link into your browser:<br />{WebUtility.HtmlEncode(resetUrl)}</p>
        </td></tr>
        <tr><td style=""padding:16px 32px 26px;border-top:1px solid #eee;text-align:center;"">
          <p style=""margin:0;font-size:.72rem;color:{Muted};"">{Brand} &middot; Secure account recovery</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>";

        var text = new StringBuilder()
            .AppendLine($"Reset your {Brand} password")
            .AppendLine()
            .AppendLine($"Hi {userName ?? "there"},")
            .AppendLine($"We received a request to reset the password for your {Brand} account.")
            .AppendLine()
            .AppendLine("Reset your password using this link:")
            .AppendLine(resetUrl)
            .AppendLine()
            .AppendLine(expiresText)
            .AppendLine("If you did not request this, you can ignore this email and your password will stay the same.")
            .AppendLine()
            .AppendLine($"{Brand} - Secure account recovery")
            .ToString();

        return new EmailTemplate(subject, html, text);
    }

    public static EmailTemplate Welcome(string? userName = null, string? shopUrl = null)
    {
        var safeName = string.IsNullOrWhiteSpace(userName) ? "there" : WebUtility.HtmlEncode(userName.Trim());
        var url = string.IsNullOrWhiteSpace(shopUrl) ? "https://tricon.example.com/products" : shopUrl!.TrimEnd('/') + "/products";
        var subject = $"Welcome to {Brand}";

        var html = $@"<!DOCTYPE html>
<html lang=""en"">
<head>
<meta charset=""utf-8"" />
<meta name=""viewport"" content=""width=device-width,initial-scale=1"" />
<title>{subject}</title>
</head>
<body style=""margin:0;padding:0;background:{Bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:{Dark};-webkit-text-size-adjust:100%;"">
  <table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""background:{Bg};padding:24px 12px;"">
    <tr><td align=""center"">
      <table role=""presentation"" width=""600"" cellpadding=""0"" cellspacing=""0"" style=""max-width:600px;width:100%;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.08);"">
        <tr><td style=""padding:28px 32px 8px;text-align:center;"">
          <div style=""font-size:1.7rem;font-weight:800;letter-spacing:-.02em;color:{Dark};"">{Brand}<span style=""color:{Primary};"">.</span></div>
        </td></tr>
        <tr><td style=""padding:8px 32px 0;"">
          <h1 style=""margin:0 0 10px;font-size:1.35rem;line-height:1.25;color:{Dark};"">Welcome to {Brand}</h1>
          <p style=""margin:0 0 18px;font-size:.95rem;line-height:1.6;color:{Muted};"">Hi {safeName}, your account is ready. Start exploring millions of products with great prices and protected delivery.</p>
        </td></tr>
        <tr><td align=""center"" style=""padding:0 32px 22px;"">
          <a href=""{WebUtility.HtmlEncode(url)}"" style=""display:block;max-width:320px;margin:0 auto;padding:13px 22px;border-radius:12px;background:{Primary};color:#fff;text-decoration:none;font-weight:700;font-size:.95rem;text-align:center;"">Start shopping</a>
        </td></tr>
        <tr><td style=""padding:16px 32px 26px;border-top:1px solid #eee;text-align:center;"">
          <p style=""margin:0;font-size:.72rem;color:{Muted};"">{Brand} &middot; Smarter shopping, better living.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>";

        var text = new StringBuilder()
            .AppendLine($"Welcome to {Brand}")
            .AppendLine()
            .AppendLine($"Hi {userName ?? "there"},")
            .AppendLine("Your account is ready. Start exploring millions of products with great prices and protected delivery.")
            .AppendLine()
            .AppendLine("Start shopping:")
            .AppendLine(url)
            .AppendLine()
            .AppendLine($"{Brand} - Smarter shopping, better living.")
            .ToString();

        return new EmailTemplate(subject, html, text);
    }

    public static EmailTemplate OrderPlaced(
        int orderId,
        string? customerName,
        decimal total,
        decimal shippingCost,
        decimal taxAmount,
        decimal discount,
        string? paymentMethod,
        string? trackUrl = null)
    {
        var safeName = string.IsNullOrWhiteSpace(customerName) ? "there" : WebUtility.HtmlEncode(customerName.Trim());
        var subject = $"{Brand} Order #{orderId} Confirmed";
        var url = string.IsNullOrWhiteSpace(trackUrl) ? "http://localhost:5173/track-order" : trackUrl!;
        var rows = new StringBuilder()
            .Append($@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Order #:</strong> {orderId}</p>")
            .Append($@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Payment:</strong> {WebUtility.HtmlEncode((paymentMethod ?? "cod").ToUpperInvariant())}</p>");
        if (discount > 0)
            rows.Append($@"<p style=""margin:0 0 6px;font-size:.9rem;color:#059669;""><strong>Discount:</strong> -${discount:F2}</p>");
        rows.Append($@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Shipping:</strong> {(shippingCost == 0 ? "Free" : $"${shippingCost:F2}")}</p>");
        if (taxAmount > 0)
            rows.Append($@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Tax:</strong> ${taxAmount:F2}</p>");
        rows.Append($@"<p style=""margin:8px 0 0;font-size:1.05rem;color:{Dark};""><strong>Total: ${total:F2}</strong></p>");

        var html = BuildCardLayout(
            subject,
            $"Order #{orderId} confirmed",
            $"Hi {safeName}, thank you for shopping with {Brand}! We have received your order and will keep you updated as it progresses.",
            rows.ToString(),
            "Track your order",
            url,
            $"{Brand} · Thank you for your order");

        var text = $"Order #{orderId} Confirmed\n\nHi {customerName ?? "there"},\nThank you for your order! Total: ${total:F2} ({paymentMethod ?? "cod"}).\nTrack your order: {url}";
        return new EmailTemplate(subject, html, text);
    }

    public static EmailTemplate OrderStatusChanged(
        int orderId,
        string? customerName,
        string newStatus,
        string? trackingNumber = null,
        string? carrier = null,
        string? trackUrl = null)
    {
        var safeName = string.IsNullOrWhiteSpace(customerName) ? "there" : WebUtility.HtmlEncode(customerName.Trim());
        var safeStatus = WebUtility.HtmlEncode(newStatus);
        var isCancelled = string.Equals(newStatus, "Cancelled", StringComparison.OrdinalIgnoreCase);
        var subject = isCancelled
            ? $"{Brand} Order #{orderId} Cancelled"
            : $"{Brand} Order #{orderId} Update: {newStatus}";

        var intro = newStatus switch
        {
            "Processing" => $"Hi {safeName}, your order #{orderId} is now being prepared and packed.",
            "Shipped"    => $"Hi {safeName}, great news! Your order #{orderId} has been shipped.",
            "Delivered"  => $"Hi {safeName}, your order #{orderId} has been delivered. We hope you love it!",
            "Cancelled"  => $"Hi {safeName}, your order #{orderId} has been cancelled. Any reserved stock has been released.",
            _            => $"Hi {safeName}, the status of your order #{orderId} has been updated to {safeStatus}.",
        };

        var extra = new StringBuilder()
            .Append($@"<p style=""margin:0 0 6px;font-size:.95rem;color:{Dark};""><strong>Status:</strong> {safeStatus}</p>");
        if (!string.IsNullOrWhiteSpace(trackingNumber))
        {
            var carrierText = string.IsNullOrWhiteSpace(carrier) ? "" : $"{WebUtility.HtmlEncode(carrier)} · ";
            extra.Append($@"<p style=""margin:0;font-size:.9rem;color:{Dark};""><strong>Tracking:</strong> {carrierText}{WebUtility.HtmlEncode(trackingNumber)}</p>");
        }

        var url = string.IsNullOrWhiteSpace(trackUrl) ? "http://localhost:5173/track-order" : trackUrl!;
        var html = BuildCardLayout(
            subject,
            isCancelled ? $"Order #{orderId} cancelled" : $"Order #{orderId} is {safeStatus}",
            intro,
            extra.ToString(),
            "Track your order",
            url,
            $"{Brand} · Order status notification");

        var text = $"{subject}\n\n{intro}\n" +
                   (string.IsNullOrWhiteSpace(trackingNumber) ? "" : $"Tracking: {carrier} {trackingNumber}\n") +
                   $"Track order: {url}";
        return new EmailTemplate(subject, html, text);
    }

    public static EmailTemplate ShipmentCreated(
        int orderId,
        string? customerName,
        string carrier,
        string trackingNumber,
        string? service,
        DateTime? estimatedDeliveryAt,
        string? trackUrl = null)
    {
        var safeName = string.IsNullOrWhiteSpace(customerName) ? "there" : WebUtility.HtmlEncode(customerName.Trim());
        var subject = $"{Brand} Order #{orderId} Shipped — Tracking #{trackingNumber}";
        var url = string.IsNullOrWhiteSpace(trackUrl) ? "https://tricontraders.com/track-order" : trackUrl!;
        var est = estimatedDeliveryAt.HasValue ? estimatedDeliveryAt.Value.ToString("MMM dd, yyyy") : "3–7 business days";
        var details = $@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Carrier:</strong> {WebUtility.HtmlEncode(carrier)} ({WebUtility.HtmlEncode(service ?? "Standard")})</p>
                         <p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Tracking #:</strong> {WebUtility.HtmlEncode(trackingNumber)}</p>
                         <p style=""margin:0;font-size:.9rem;color:{Dark};""><strong>Estimated Delivery:</strong> {est}</p>";
        var html = BuildCardLayout(
            subject,
            "Your order is on the way!",
            $"Hi {safeName}, a shipment for order #{orderId} has been dispatched.",
            details,
            "Track Shipment",
            url,
            $"{Brand} · US Shipping & Fulfillment");
        var text = $"Hi {customerName ?? "there"}, Order #{orderId} shipped via {carrier}. Tracking: {trackingNumber}. Est. delivery: {est}. Track: {url}";
        return new EmailTemplate(subject, html, text);
    }

    public static EmailTemplate RefundConfirmed(int orderId, string? customerName, decimal amount, string? reason = null)
    {
        var safeName = string.IsNullOrWhiteSpace(customerName) ? "there" : WebUtility.HtmlEncode(customerName.Trim());
        var subject = $"{Brand} Refund Processed for Order #{orderId}";
        var details = $@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Order #:</strong> #{orderId}</p>
                         <p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Refund Amount:</strong> ${amount:F2}</p>
                         {(string.IsNullOrWhiteSpace(reason) ? "" : $@"<p style=""margin:0;font-size:.9rem;color:{Dark};""><strong>Reason:</strong> {WebUtility.HtmlEncode(reason)}</p>")}";
        var html = BuildCardLayout(
            subject,
            "Refund Confirmation",
            $"Hi {safeName}, a refund of ${amount:F2} has been processed for order #{orderId}. Please allow 3–7 business days for funds to appear.",
            details,
            "View Orders",
            "https://tricontraders.com/profile",
            $"{Brand} · Customer Support");
        var text = $"Hi {customerName ?? "there"}, a refund of ${amount:F2} was processed for Order #{orderId}.";
        return new EmailTemplate(subject, html, text);
    }

    public static EmailTemplate SupportReceived(
        int submissionId,
        string type,
        string? name,
        string? orderRef,
        string? reason)
    {
        var label = type switch
        {
            "dispute" => "Dispute",
            "seller_application" => "Seller Application",
            _ => "Support Request",
        };
        var safeName = string.IsNullOrWhiteSpace(name) ? "there" : WebUtility.HtmlEncode(name.Trim());
        var subject = $"{Brand} {label} #{submissionId} Received";

        var details = new StringBuilder()
            .Append($@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Reference:</strong> #{submissionId}</p>");
        if (!string.IsNullOrWhiteSpace(orderRef))
            details.Append($@"<p style=""margin:0 0 6px;font-size:.9rem;color:{Dark};""><strong>Order #:</strong> {WebUtility.HtmlEncode(orderRef)}</p>");
        if (!string.IsNullOrWhiteSpace(reason))
            details.Append($@"<p style=""margin:0;font-size:.9rem;color:{Dark};""><strong>Topic:</strong> {WebUtility.HtmlEncode(reason)}</p>");

        var html = BuildCardLayout(
            subject,
            $"{label} received (#{submissionId})",
            $"Hi {safeName}, we have received your {label.ToLowerInvariant()} and our team will respond by email within 1–2 business days.",
            details.ToString(),
            "Visit Help Center",
            "http://localhost:5173/help",
            $"{Brand} · Customer Support");

        var text = $"{subject}\n\nHi {name ?? "there"},\nWe received your {label.ToLowerInvariant()} (Ref #{submissionId}) and will reply within 1-2 business days.";
        return new EmailTemplate(subject, html, text);
    }

    private static string BuildCardLayout(
        string title,
        string heading,
        string intro,
        string detailsHtml,
        string ctaLabel,
        string ctaUrl,
        string footerText)
    {
        return $@"<!DOCTYPE html>
<html lang=""en"">
<head>
<meta charset=""utf-8"" />
<meta name=""viewport"" content=""width=device-width,initial-scale=1"" />
<title>{WebUtility.HtmlEncode(title)}</title>
</head>
<body style=""margin:0;padding:0;background:{Bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:{Dark};"">
  <table role=""presentation"" width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""background:{Bg};padding:24px 12px;"">
    <tr><td align=""center"">
      <table role=""presentation"" width=""600"" cellpadding=""0"" cellspacing=""0"" style=""max-width:600px;width:100%;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.08);"">
        <tr><td style=""padding:28px 32px 8px;text-align:center;"">
          <div style=""font-size:1.7rem;font-weight:800;letter-spacing:-.02em;color:{Dark};"">{Brand}<span style=""color:{Primary};"">.</span></div>
        </td></tr>
        <tr><td style=""padding:8px 32px 0;"">
          <h1 style=""margin:0 0 10px;font-size:1.35rem;line-height:1.25;color:{Dark};"">{WebUtility.HtmlEncode(heading)}</h1>
          <p style=""margin:0 0 16px;font-size:.95rem;line-height:1.6;color:{Muted};"">{intro}</p>
          <div style=""background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:14px 16px;margin-bottom:20px;"">{detailsHtml}</div>
        </td></tr>
        <tr><td align=""center"" style=""padding:0 32px 24px;"">
          <a href=""{WebUtility.HtmlEncode(ctaUrl)}"" style=""display:block;max-width:280px;margin:0 auto;padding:13px 22px;border-radius:12px;background:{Primary};color:#fff;text-decoration:none;font-weight:700;font-size:.95rem;text-align:center;"">{WebUtility.HtmlEncode(ctaLabel)}</a>
        </td></tr>
        <tr><td style=""padding:16px 32px 26px;border-top:1px solid #eee;text-align:center;"">
          <p style=""margin:0;font-size:.72rem;color:{Muted};"">{WebUtility.HtmlEncode(footerText)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>";
    }
}