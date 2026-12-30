using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Tricon.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddStripeEventUniqueIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "EventId",
                table: "StripeEventLogs",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.CreateIndex(
                name: "IX_StripeEventLogs_EventId",
                table: "StripeEventLogs",
                column: "EventId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_StripeEventLogs_EventId",
                table: "StripeEventLogs");

            migrationBuilder.AlterColumn<string>(
                name: "EventId",
                table: "StripeEventLogs",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");
        }
    }
}
