using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Tricon.Api.Migrations
{
    /// <inheritdoc />
    public partial class MakeProductReviewUserIdNullable : Migration
    {
        /// <inheritdoc />
protected override void Up(MigrationBuilder migrationBuilder)
    {
        // SQL Server cannot alter a column while a filtered index references it.
        migrationBuilder.DropIndex(
            name: "IX_ProductReviews_ProductId_UserId",
            table: "ProductReviews");

        migrationBuilder.AlterColumn<string>(
            name: "UserId",
            table: "ProductReviews",
            type: "nvarchar(450)",
            nullable: true,
            oldClrType: typeof(string),
            oldType: "nvarchar(450)");

        migrationBuilder.CreateIndex(
            name: "IX_ProductReviews_ProductId_UserId",
            table: "ProductReviews",
            columns: new[] { "ProductId", "UserId" },
            unique: true,
            filter: "[UserId] IS NOT NULL");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_ProductReviews_ProductId_UserId",
            table: "ProductReviews");

        migrationBuilder.AlterColumn<string>(
            name: "UserId",
            table: "ProductReviews",
            type: "nvarchar(450)",
            nullable: false,
            defaultValue: "",
            oldClrType: typeof(string),
            oldType: "nvarchar(450)",
            oldNullable: true);

        migrationBuilder.CreateIndex(
            name: "IX_ProductReviews_ProductId_UserId",
            table: "ProductReviews",
            columns: new[] { "ProductId", "UserId" },
            unique: true,
            filter: "[UserId] IS NOT NULL");
    }
    }
}
