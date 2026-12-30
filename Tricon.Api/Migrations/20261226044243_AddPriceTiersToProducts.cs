using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Tricon.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddPriceTiersToProducts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "PriceTiersJson",
                table: "Products",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "[]");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PriceTiersJson",
                table: "Products");
        }
    }
}
