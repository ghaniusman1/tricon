using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using Tricon.Api.Models;

namespace Tricon.Api.Data;

/// <summary>
/// Idempotent seed: each section only runs when its table is empty.
/// Safe to call on every startup — no duplicates.
/// </summary>
public static class DbSeeder
{
    private static readonly JsonSerializerOptions _j = new();

    public static async Task SeedAsync(IServiceProvider services)
    {
        var db          = services.GetRequiredService<AppDbContext>();
        var userManager = services.GetRequiredService<UserManager<AppUser>>();
        var roleManager = services.GetRequiredService<RoleManager<IdentityRole>>();

        // Migrations are applied in Program.cs before seeding.
        // Ensure Slug column exists (defensive for legacy databases).
        await db.Database.ExecuteSqlRawAsync(
            @"IF NOT EXISTS (SELECT * FROM sys.columns WHERE Name = N'Slug' AND Object_ID = Object_ID(N'Products'))
              ALTER TABLE Products ADD Slug NVARCHAR(200) NOT NULL DEFAULT '';");

        await SeedRolesAsync(roleManager);
        await SeedAdminAsync(userManager);
        await SeedCategoriesAsync(db);
        await SeedBannersAsync(db);
        await SeedProductsAsync(db);
        await SeedReviewsAsync(db);
        await SeedCouponsAsync(db);
        await SeedSettingsAsync(db);
        await SeedMenusAsync(db);
        await SeedPagesAsync(db);
    }

    // ── Roles ────────────────────────────────────────────────────────────────
    private static async Task SeedRolesAsync(RoleManager<IdentityRole> rm)
    {
        foreach (var role in new[] { "Admin", "Editor", "Customer" })
            if (!await rm.RoleExistsAsync(role))
                await rm.CreateAsync(new IdentityRole(role));
    }

    // ── Admin user ───────────────────────────────────────────────────────────
    private static async Task SeedAdminAsync(UserManager<AppUser> um)
    {
        const string email = "admin@tricon.com";
        if (await um.FindByEmailAsync(email) is not null) return;

        var admin = new AppUser
        {
            UserName       = email,
            Email          = email,
            FullName       = "Tricon Admin",
            EmailConfirmed = true,
        };
        await um.CreateAsync(admin, "Admin23!");
        await um.AddToRoleAsync(admin, "Admin");
    }

    // ── Categories ───────────────────────────────────────────────────────────
    private static async Task SeedCategoriesAsync(AppDbContext db)
    {
        if (await db.Categories.AnyAsync()) return;

        var cats = new[]
        {
            new Category { Slug = "womens-clothing",      Name = "Women's Clothing",    Icon = "👗", SizesJson = J("S","M","L","XL","2XL") },
            new Category { Slug = "mens-clothing",        Name = "Men's Clothing",       Icon = "👔", SizesJson = J("S","M","L","XL","2XL") },
            new Category { Slug = "phones-and-telecom",   Name = "Phones & Telecom",     Icon = "📱", SizesJson = "[]" },
            new Category { Slug = "computer-and-office",  Name = "Computer & Office",    Icon = "💻", SizesJson = "[]" },
            new Category { Slug = "consumer-electronics", Name = "Consumer Electronics", Icon = "🎧", SizesJson = "[]" },
            new Category { Slug = "jewelry-and-watches",  Name = "Jewelry & Watches",    Icon = "⌚", SizesJson = "[]" },
            new Category { Slug = "home-and-garden",      Name = "Home & Garden",        Icon = "🏡", SizesJson = "[]" },
            new Category { Slug = "bags-and-shoes",       Name = "Bags & Shoes",         Icon = "👜", SizesJson = J("36","37","38","39","40","41","42") },
            new Category { Slug = "toys-and-hobbies",     Name = "Toys & Hobbies",       Icon = "🧸", SizesJson = "[]" },
            new Category { Slug = "sports-and-outdoors",  Name = "Sports & Outdoors",    Icon = "⚽", SizesJson = "[]" },
            new Category { Slug = "beauty-and-health",    Name = "Beauty & Health",      Icon = "💄", SizesJson = "[]" },
            new Category { Slug = "automobiles",          Name = "Automobiles",          Icon = "🚗", SizesJson = "[]" },
        };
        await db.Categories.AddRangeAsync(cats);
        await db.SaveChangesAsync();
    }

    // ── Banner slides ────────────────────────────────────────────────────────
    private static async Task SeedBannersAsync(AppDbContext db)
    {
        if (await db.BannerSlides.AnyAsync()) return;

        await db.BannerSlides.AddRangeAsync(
            new BannerSlide
            {
                SortOrder  = 1,
                Background = "linear-gradient(120deg,#ff4d2e,#ff9a3c)",
                Title      = "Tricon Mega Sale",
                Subtitle   = "Up to 70% off · Free shipping on thousands of items",
                CtaLabel   = "Shop deals",
                CtaUrl     = "/products?deal=1",
            },
            new BannerSlide
            {
                SortOrder  = 2,
                Background = "linear-gradient(120deg,#1f2a44,#3b5bdb)",
                Title      = "Smart Tech Week",
                Subtitle   = "Earbuds, watches, chargers & more from US $1.99",
                CtaLabel   = "Explore tech",
                CtaUrl     = "/products?cat=consumer-electronics",
            },
            new BannerSlide
            {
                SortOrder  = 3,
                Background = "linear-gradient(120deg,#0f766e,#34d399)",
                Title      = "Fresh Fashion Drop",
                Subtitle   = "New season styles for her and him",
                CtaLabel   = "Shop fashion",
                CtaUrl     = "/products?cat=womens-clothing",
            }
        );
        await db.SaveChangesAsync();
    }

    // ── Products ─────────────────────────────────────────────────────────────
    private static async Task SeedProductsAsync(AppDbContext db)
    {
        if (await db.Products.AnyAsync()) return;

        // colour palette (index loops with product id)
        var colorPool = new[]
        {
            new { name = "Black", hex = "#111"     },
            new { name = "White", hex = "#f1f1f1"  },
            new { name = "Blue",  hex = "#3b82c4"  },
            new { name = "Red",   hex = "#e03e3e"  },
            new { name = "Green", hex = "#4c9a62"  },
        };

        // (title, categorySlug, categoryName, price, oldPrice, rating, sold, description, specs[][])
        var raw = new (string Title, string Slug, string CatName, decimal Price, decimal OldPrice, double Rating, int Sold, string Desc, string[][] Specs)[]
        {
            (
                "Wireless Bluetooth 5.3 Earbuds with Noise Cancelling",
                "consumer-electronics", "Consumer Electronics",
                12.99m, 29.99m, 4.7, 18420,
                "Experience crystal-clear audio with the latest Bluetooth 5.3 chip. Passive noise cancellation blocks ambient sound so you can focus on what you love. IPX5 waterproof rating keeps them safe through rain and workouts. Up to 30-hour total battery life with the charging case.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Connectivity","Bluetooth 5.3"}, new[]{"Battery","7h + 23h case"}, new[]{"Water Rating","IPX5"}, new[]{"Warranty","12 months"}, new[]{"Package","Earbuds × 2, Case × 1, USB-C Cable × 1"} }
            ),
            (
                "Smart Watch Men Women Fitness Tracker Heart Rate AMOLED",
                "jewelry-and-watches", "Jewelry & Watches",
                24.50m, 59.00m, 4.6, 9210,
                "Stay on top of your health with a 1.9″ AMOLED always-on display, 24/7 heart-rate monitoring, SpO2 tracking, and 100+ sport modes. 7-day battery life and 5ATM water resistance. Compatible with iOS and Android.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Display","1.9\" AMOLED"}, new[]{"Battery","7 days"}, new[]{"Water Rating","5ATM"}, new[]{"Compatibility","iOS & Android"}, new[]{"Warranty","12 months"} }
            ),
            (
                "Portable Mini Bluetooth Speaker Waterproof Outdoor",
                "consumer-electronics", "Consumer Electronics",
                9.80m, 21.00m, 4.5, 12650,
                "360° surround sound in a palm-sized body. IPX7 waterproof for pool and beach use. Pairs with two devices simultaneously. 12-hour playtime per charge.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Output","5W"}, new[]{"Battery","12h"}, new[]{"Water Rating","IPX7"}, new[]{"Warranty","12 months"} }
            ),
            (
                "Ladies High Waist Wide Leg Denim Jeans Casual",
                "womens-clothing", "Women's Clothing",
                15.99m, 32.00m, 4.6, 7340,
                "Flattering high-rise cut with a relaxed wide leg. Made from premium stretch denim that holds its shape wash after wash. Available in classic blue and clean white.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Material","97% Cotton, 3% Elastane"}, new[]{"Fit","Wide leg"}, new[]{"Care","Machine wash 30°C"}, new[]{"Origin","Mainland China"} }
            ),
            (
                "Summer Floral Long Dress Women Boho Beach Sundress",
                "womens-clothing", "Women's Clothing",
                11.49m, 26.00m, 4.5, 5120,
                "Lightweight chiffon dress with a vibrant floral print. V-neck, adjustable spaghetti straps, and a flowy silhouette perfect for the beach or a summer brunch.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Material","100% Chiffon"}, new[]{"Length","Maxi"}, new[]{"Care","Hand wash cold"}, new[]{"Origin","Mainland China"} }
            ),
            (
                "Oversized Cotton T-Shirt Men Streetwear Loose Fit",
                "mens-clothing", "Men's Clothing",
                6.99m, 14.99m, 4.7, 22800,
                "Drop-shoulder cut with a boxy fit that pairs with anything. 220 gsm 100% ring-spun cotton keeps it soft and durable. Pre-shrunk so your size stays true.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Material","100% Ring-spun Cotton"}, new[]{"Weight","220 gsm"}, new[]{"Fit","Oversized"}, new[]{"Care","Machine wash 40°C"} }
            ),
            (
                "Men Casual Slim Fit Zip Hoodie Autumn Winter",
                "mens-clothing", "Men's Clothing",
                17.90m, 38.00m, 4.6, 4390,
                "Brushed fleece interior for warmth without bulk. Full-length YKK zipper, kangaroo pocket with hidden zip, and ribbed cuffs and hem. Available in 5 seasonal colours.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Material","80% Cotton, 20% Polyester"}, new[]{"Closure","Full-zip YKK"}, new[]{"Fit","Slim"}, new[]{"Care","Machine wash 30°C"} }
            ),
            (
                "Fast Charging USB-C Cable 100W 2m Braided",
                "phones-and-telecom", "Phones & Telecom",
                2.49m, 6.99m, 4.8, 51200,
                "Nylon-braided 100W USB-C to USB-C cable supports PD 3.0 fast charging and 10 Gbps data transfer. Tested to 10 000 bend cycles. Works with MacBook, iPad, Android, and more.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Power","100W PD 3.0"}, new[]{"Data","10 Gbps"}, new[]{"Length","2 m"}, new[]{"Bend cycles","10 000+"} }
            ),
            (
                "65W GaN Fast Charger Dual Port PD Adapter",
                "phones-and-telecom", "Phones & Telecom",
                13.20m, 27.50m, 4.7, 8730,
                "GaN III technology packs 65W into a palm-sized plug. One USB-C port at 65W alone, or 45W+20W split across two ports. Charges a MacBook to 50% in under 30 minutes.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Total Power","65W"}, new[]{"Ports","2× USB-C"}, new[]{"Certifications","CE, FCC, RoHS"}, new[]{"Warranty","18 months"} }
            ),
            (
                "Phone Case Shockproof Clear Cover for Smartphones",
                "phones-and-telecom", "Phones & Telecom",
                1.99m, 5.49m, 4.4, 33100,
                "Military-grade drop protection with a 1.5mm raised bezel guarding the screen and camera. Crystal-clear TPU + hard PC back shows off your phone's colour without yellowing.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Material","TPU + PC"}, new[]{"Drop protection","MIL-STD-810G"}, new[]{"Compatibility","Universal fit (see variants)"} }
            ),
            (
                "Mechanical Gaming Keyboard RGB Backlit Hot-swappable",
                "computer-and-office", "Computer & Office",
                28.00m, 64.00m, 4.7, 6120,
                "Tenkeyless hot-swap board with per-key RGB and 16.8 M colour customisation. Ships with Gateron Red linear switches (pre-lubed). Aluminium top plate for rigidity. PBT double-shot keycaps included.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Layout","TKL (87-key)"}, new[]{"Switch","Gateron Red (hot-swap)"}, new[]{"Lighting","Per-key RGB"}, new[]{"Keycaps","PBT double-shot"}, new[]{"Connection","USB-C detachable"} }
            ),
            (
                "Ergonomic Wireless Mouse 2.4G Silent Click",
                "computer-and-office", "Computer & Office",
                5.90m, 13.00m, 4.6, 19780,
                "Vertical ergonomic shape reduces wrist strain. 2.4 GHz nano receiver gives a stable 10 m wireless range. 3-level adjustable DPI (800/1200/1600). Silent clicks tested to 5 million cycles.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"DPI","800/1200/1600"}, new[]{"Range","10 m"}, new[]{"Battery","AA × 1 (12-month life)"}, new[]{"Buttons","6 (silent main clicks)"} }
            ),
            (
                "Laptop Backpack Anti-Theft Waterproof USB Charging",
                "bags-and-shoes", "Bags & Shoes",
                16.80m, 36.00m, 4.7, 7480,
                "Fits laptops up to 17\". Hidden zip back-panel pocket. Luggage sleeve for easy airport transit. External USB-A charging port wired to an internal cable slot. 35L capacity.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Capacity","35 L"}, new[]{"Laptop fit","Up to 17\""}, new[]{"Material","600D polyester"}, new[]{"USB port","External USB-A"} }
            ),
            (
                "Running Sneakers Lightweight Breathable Sport Shoes",
                "bags-and-shoes", "Bags & Shoes",
                21.50m, 49.00m, 4.5, 11250,
                "Engineered mesh upper with strategic ventilation zones keeps feet cool on long runs. EVA midsole cushioning absorbs impact. Rubber outsole grip tested on dry and wet surfaces.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Upper","Engineered mesh"}, new[]{"Midsole","EVA foam"}, new[]{"Outsole","Rubber"}, new[]{"Weight","~250g per shoe (size 42)"} }
            ),
            (
                "Genuine Leather Crossbody Bag Women Small Handbag",
                "bags-and-shoes", "Bags & Shoes",
                18.90m, 44.00m, 4.6, 3890,
                "Full-grain genuine leather with a suede lining. Adjustable strap (60–120 cm), gold-tone hardware, and a rear zip pocket. Fits a 6.7″ phone, cards, keys, and essentials.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Material","Full-grain genuine leather"}, new[]{"Lining","Suede"}, new[]{"Dimensions","22 × 16 × 7 cm"}, new[]{"Hardware","Gold-tone"} }
            ),
            (
                "Stainless Steel Insulated Water Bottle 750ml",
                "sports-and-outdoors", "Sports & Outdoors",
                7.50m, 16.00m, 4.8, 15400,
                "Double-wall vacuum insulation keeps drinks cold 24h and hot 12h. BPA-free 18/8 food-grade stainless steel. Wide-mouth opening fits standard ice cubes. Sweat-proof exterior.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Capacity","750 ml"}, new[]{"Material","18/8 Stainless Steel"}, new[]{"Insulation","24h cold, 12h hot"}, new[]{"BPA","BPA-free"} }
            ),
            (
                "Non-Slip Yoga Mat 6mm Eco-Friendly with Strap",
                "sports-and-outdoors", "Sports & Outdoors",
                10.90m, 24.00m, 4.7, 8650,
                "Natural tree-rubber base provides superior grip on hardwood and tile. 6mm cushioning is thick enough for joint comfort. Closed-cell surface resists moisture and bacteria. Includes carrying strap.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Thickness","6 mm"}, new[]{"Material","Natural rubber + TPE"}, new[]{"Dimensions","183 × 61 cm"}, new[]{"Includes","Carrying strap"} }
            ),
            (
                "Adjustable Dumbbell Set Home Gym Workout",
                "sports-and-outdoors", "Sports & Outdoors",
                34.00m, 79.00m, 4.6, 2740,
                "One pair replaces 15 sets of dumbbells. Dial-selector adjusts from 2.5 kg to 24 kg in 2.5 kg increments in seconds. Chrome-plated steel plates with ABS housing. Includes storage tray.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Weight range","2.5 kg – 24 kg per hand"}, new[]{"Increments","2.5 kg"}, new[]{"Material","Chrome-plated steel + ABS"}, new[]{"Includes","2 handles, plates, tray"} }
            ),
            (
                "LED Desk Lamp Touch Dimming USB Eye Protection",
                "home-and-garden", "Home & Garden",
                8.70m, 19.00m, 4.7, 10320,
                "5-level dimming and 3 colour temperatures (warm/neutral/cool) adjusted by a single touch. Built-in USB-A charging port. 180° adjustable arm and head. Auto-off timer at 30/60 min.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Brightness","5 levels"}, new[]{"Colour temp","3000K / 4500K / 6000K"}, new[]{"USB port","USB-A 5W"}, new[]{"Timer","30 / 60 min"} }
            ),
            (
                "Ceramic Coffee Mug Set of 4 Nordic Style",
                "home-and-garden", "Home & Garden",
                14.30m, 31.00m, 4.6, 4580,
                "Hand-painted Nordic geometric design on lead-free, food-safe stoneware. 350ml capacity. Microwave and dishwasher safe. Comes in a gift box — perfect for a housewarming.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Material","Stoneware ceramic"}, new[]{"Capacity","350 ml each"}, new[]{"Set","4 mugs"}, new[]{"Dishwasher safe","Yes"}, new[]{"Gift box","Included"} }
            ),
            (
                "Scented Soy Candle Lavender Relaxing Home Decor",
                "home-and-garden", "Home & Garden",
                3.99m, 9.99m, 4.5, 9120,
                "100% natural soy wax with a 10% lavender essential oil blend. Cotton wick with no lead. Burns cleanly for 40+ hours. Hand-poured in a reusable amber glass jar.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Wax","100% soy"}, new[]{"Scent","Lavender essential oil"}, new[]{"Burn time","40+ hours"}, new[]{"Jar","Reusable amber glass"} }
            ),
            (
                "Building Blocks Creative City Set Kids Toy 600pcs",
                "toys-and-hobbies", "Toys & Hobbies",
                12.50m, 28.00m, 4.8, 6670,
                "600 pieces compatible with all major brick brands. Includes a city street scene with a police station, fire truck, and café. ASTM & EN71 certified. Suitable for ages 6+.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Pieces","600"}, new[]{"Theme","City"}, new[]{"Age","6+"}, new[]{"Certifications","ASTM, EN71"} }
            ),
            (
                "RC Drone 4K HD Camera Foldable for Beginners",
                "toys-and-hobbies", "Toys & Hobbies",
                39.90m, 99.00m, 4.4, 2310,
                "One-key takeoff & landing makes this the easiest drone to learn on. 4K 90° adjustable camera with EIS stabilisation. 25-min flight time, 500m control range. Folds to the size of a smartphone.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Camera","4K EIS"}, new[]{"Flight time","25 min"}, new[]{"Range","500 m"}, new[]{"Features","Altitude hold, Headless mode, Return to home"} }
            ),
            (
                "Vitamin C Face Serum Hydrating Anti-Aging 30ml",
                "beauty-and-health", "Beauty & Health",
                4.80m, 12.00m, 4.6, 27300,
                "20% stabilised Vitamin C + Hyaluronic Acid + Vitamin E triple-action formula. Brightens dark spots, boosts collagen, and delivers all-day hydration. Suitable for all skin types. Dermatologist-tested.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Active","20% Vitamin C, HA, Vit E"}, new[]{"Volume","30 ml"}, new[]{"Skin type","All"}, new[]{"Cruelty-free","Yes"} }
            ),
            (
                "Electric Facial Cleansing Brush Waterproof",
                "beauty-and-health", "Beauty & Health",
                9.40m, 22.00m, 4.5, 5890,
                "Sonic vibration at 7000 RPM removes 99.5% of dirt, oil, and makeup residue. 3 speed settings. IPX7 fully waterproof for use in the shower. Soft silicone head, rechargeable via USB.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Vibration","7000 RPM"}, new[]{"Speeds","3"}, new[]{"Water rating","IPX7"}, new[]{"Charge","USB magnetic"} }
            ),
            (
                "Car Phone Holder Magnetic Dashboard Mount",
                "automobiles", "Automobiles",
                3.20m, 8.50m, 4.7, 24600,
                "N52 neodymium magnets hold any phone up to 400g securely, even on bumpy roads. 360° ball-joint rotation. Adhesive pad + suction-cup base included. Leaves no sticky residue.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Magnet","N52 neodymium"}, new[]{"Rotation","360°"}, new[]{"Mount","Adhesive + suction cup"}, new[]{"Max phone weight","400 g"} }
            ),
            (
                "Car Vacuum Cleaner Portable Cordless Mini",
                "automobiles", "Automobiles",
                15.50m, 35.00m, 4.5, 3560,
                "8000 Pa suction in a 500g handheld body. Runs 25 min on a single charge (USB-C). Two nozzle attachments for vents and tight gaps. HEPA filter captures 99.9% of fine dust.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Suction","8000 Pa"}, new[]{"Battery life","25 min"}, new[]{"Filter","HEPA"}, new[]{"Weight","500 g"} }
            ),
            (
                "Stainless Steel Quartz Watch Minimalist Men",
                "jewelry-and-watches", "Jewelry & Watches",
                19.00m, 48.00m, 4.6, 4120,
                "Japanese Miyota quartz movement. Scratch-resistant sapphire crystal glass. 316L stainless steel case and bracelet. 50m water resistance. Slim 8mm case fits under any cuff.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Movement","Japanese Miyota quartz"}, new[]{"Glass","Sapphire crystal"}, new[]{"Water resistance","50 m"}, new[]{"Case thickness","8 mm"} }
            ),
            (
                "925 Silver Pendant Necklace Women Jewelry Gift",
                "jewelry-and-watches", "Jewelry & Watches",
                6.50m, 17.00m, 4.7, 8830,
                "Stamped 925 sterling silver pendant on a 45cm + 5cm adjustable box chain. Rhodium-plated finish prevents tarnishing. Comes in a branded gift pouch with a polishing cloth.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Chain length","45 + 5 cm adjustable"}, new[]{"Finish","Rhodium-plated"}, new[]{"Includes","Gift pouch, polishing cloth"} }
            ),
            (
                "Wireless Charging Pad 15W Qi Fast Charger",
                "phones-and-telecom", "Phones & Telecom",
                5.60m, 14.00m, 4.6, 13270,
                "15W for Samsung Galaxy, 12W for Huawei, 7.5W for iPhone, and 5W universal Qi. LED indicator, anti-slip silicone base, and foreign-object detection. No overcharging protection included.",
                new[]{ new[]{"Brand","Tricon"}, new[]{"Max power","15W"}, new[]{"Standard","Qi"}, new[]{"Cable","USB-C (included)"}, new[]{"Protection","FOD, over-charge, over-heat"} }
            ),
        };

        var sizedSlugs = new HashSet<string> { "womens-clothing", "mens-clothing", "bags-and-shoes" };

        var products = raw.Select((d, i) =>
        {
            var id    = i + 1;
            var pct   = (int)Math.Round((1m - d.Price / d.OldPrice) * 100);
            var count = 3 + (id % 3); // 3, 4, or 5 colours per product

            var colors = colorPool.Take(count)
                .Select(c => new { name = c.name, hex = c.hex })
                .ToArray();

            // 5 gallery images per product (picsum gives stable images per seed string)
            var images = Enumerable.Range(1, 5)
                .Select(n => $"https://picsum.photos/seed/tricon-{id}-{n}/800/800")
                .ToArray();

            var specs = d.Specs
                .Select(s => new { key = s[0], value = s[1] })
                .ToArray();

            return new Product
            {
                Title        = d.Title,
                Description  = d.Desc,
                Price        = d.Price,
                OldPrice     = d.OldPrice,
                Discount     = pct,
                Stock        = 120 + ((id * 37) % 900),
                Sold         = d.Sold,
                Rating       = d.Rating,
                Reviews      = (int)Math.Round(d.Sold * 0.18),
                FreeShipping = id % 4 != 0,
                Image        = $"https://picsum.photos/seed/tricon-{id}-1/400/400",
                ImagesJson   = JsonSerializer.Serialize(images),
                ColorsJson   = JsonSerializer.Serialize(colors),
                SizesJson    = sizedSlugs.Contains(d.Slug) ? J("S","M","L","XL","2XL") : "[]",
                SpecsJson    = JsonSerializer.Serialize(specs),
                PriceTiersJson = "[]",
                CategorySlug = d.Slug,
                CategoryName = d.CatName,
                Slug         = Slugify(d.Title) + "-" + id,
            };
        }).ToList();

        await db.Products.AddRangeAsync(products);
        await db.SaveChangesAsync();
    }

    // ── Reviews ──────────────────────────────────────────────────────────────
    private static async Task SeedReviewsAsync(AppDbContext db)
    {
        if (await db.ProductReviews.AnyAsync()) return;

        // Seed 4 reviews per product (product IDs 1-30)
        var pool = new (string Name, int Stars, string Text)[]
        {
            ("A***n", 5, "Excellent quality, exactly as described. Fast delivery too!"),
            ("M***d", 5, "Very good product for this price. Packaging was great."),
            ("S***a", 4, "Good value. Colour slightly different from the photo but I like it."),
            ("K***m", 5, "Fast shipping, seller was helpful. Will buy again from Tricon."),
            ("R***i", 4, "Works perfectly. Setup was straightforward. Happy with the purchase."),
            ("F***z", 5, "Exceeded my expectations. Premium feel for the price."),
            ("N***h", 3, "Decent product but took slightly longer to arrive than expected."),
            ("T***r", 5, "Exactly what I needed. Great communication from the seller."),
        };

        var reviews = new List<ProductReview>();
        var productIds = Enumerable.Range(1, 30).ToList();

        foreach (var productId in productIds)
        {
            // give each product 4 reviews, cycling through the pool
            for (var r = 0; r < 4; r++)
            {
                var entry = pool[(productId + r) % pool.Length];
                reviews.Add(new ProductReview
                {
                    ProductId   = productId,
                    DisplayName = entry.Name,
                    Rating      = entry.Stars,
                    Body        = entry.Text,
                    CreatedAt   = DateTime.UtcNow.AddDays(-(productId + r * 3)),
                });
            }
        }

        await db.ProductReviews.AddRangeAsync(reviews);
        await db.SaveChangesAsync();
    }

    // ── Coupons ──────────────────────────────────────────────────────────────
    private static async Task SeedCouponsAsync(AppDbContext db)
    {
        if (await db.Coupons.AnyAsync()) return;

        await db.Coupons.AddRangeAsync(
            new Coupon { Code = "TRICON10", Label = "10% off your order",           MinOrderAmount = 0m,   DiscountAmount = 10, IsPercentage = true  },
            new Coupon { Code = "SAVE5",    Label = "US $5 off orders over US $20", MinOrderAmount = 20m,  DiscountAmount = 5,  IsPercentage = false },
            new Coupon { Code = "FLASH20",  Label = "20% off orders over US $50",  MinOrderAmount = 50m,  DiscountAmount = 20, IsPercentage = true  }
        );
        await db.SaveChangesAsync();
    }

    // ── Application Settings ─────────────────────────────────────────────────
    private static async Task SeedSettingsAsync(AppDbContext db)
    {
        if (await db.AppSettings.AnyAsync()) return;

        var settings = new[]
        {
            new AppSetting { Key = "site.title",              Value = "Tricon",           ValueType = "string", Description = "Website title shown in header and browser tab" },
            new AppSetting { Key = "site.tagline",            Value = "Smarter shopping, better living.", ValueType = "string", Description = "Site tagline" },
            new AppSetting { Key = "site.logo",               Value = "tricon.",          ValueType = "string", Description = "Logo text/brand" },
            new AppSetting { Key = "site.favicon",            Value = "",                 ValueType = "url", Description = "Favicon URL" },
            new AppSetting { Key = "site.copyright",          Value = "© {year} Tricon. All rights reserved.", ValueType = "string", Description = "Footer copyright text" },
            new AppSetting { Key = "site.description",        Value = "Millions of products, great prices and fast, protected delivery to your door.", ValueType = "string", Description = "Site meta description" },
            new AppSetting { Key = "contact.email",           Value = "support@tricon.com", ValueType = "string", Description = "Contact email" },
            new AppSetting { Key = "contact.phone",           Value = "+1 (555) 000-0000", ValueType = "string", Description = "Contact phone" },
            new AppSetting { Key = "contact.address",         Value = "123 Commerce Street, Business City, BC 10001", ValueType = "string", Description = "Contact address" },
            new AppSetting { Key = "shipping.free_threshold", Value = "10",               ValueType = "number", Description = "Free shipping threshold amount" },
            new AppSetting { Key = "shipping.return_days",    Value = "30",               ValueType = "number", Description = "Return policy days" },
            new AppSetting { Key = "currency.code",           Value = "USD",              ValueType = "string", Description = "Default currency code" },
            new AppSetting { Key = "currency.symbol",         Value = "$",                ValueType = "string", Description = "Default currency symbol" },
            new AppSetting { Key = "social.facebook",         Value = "",                 ValueType = "url", Description = "Facebook page URL" },
            new AppSetting { Key = "social.instagram",        Value = "",                 ValueType = "url", Description = "Instagram page URL" },
            new AppSetting { Key = "social.x",                Value = "",                 ValueType = "url", Description = "X (Twitter) page URL" },
            new AppSetting { Key = "social.youtube",          Value = "",                 ValueType = "url", Description = "YouTube channel URL" },
            new AppSetting { Key = "email.welcome_subject",   Value = "Welcome to Tricon!", ValueType = "string", Description = "Welcome email subject" },
            new AppSetting { Key = "email.order_subject",     Value = "Your Tricon Order Confirmation", ValueType = "string", Description = "Order confirmation email subject" },
        };
        await db.AppSettings.AddRangeAsync(settings);
        await db.SaveChangesAsync();
    }

    // ── Menus ────────────────────────────────────────────────────────────────
    private static async Task SeedMenusAsync(AppDbContext db)
    {
        if (await db.Menus.AnyAsync()) return;
        var headerItems = new[]
        {
            new { label = "Home", url = "/" },
            new { label = "Products", url = "/products" },
            new { label = "Categories", url = "/categories" },
            new { label = "About", url = "/page/about" },
            new { label = "Contact", url = "/page/contact" },
        };
        var footerItems = new[]
        {
            new { label = "About Us", url = "/page/about" },
            new { label = "Contact", url = "/page/contact" },
            new { label = "FAQ", url = "/page/faq" },
            new { label = "Privacy Policy", url = "/page/privacy" },
        };
        await db.Menus.AddRangeAsync(
            new Menu { Location = "header", Name = "Header Navigation", ItemsJson = JsonSerializer.Serialize(headerItems) },
            new Menu { Location = "footer", Name = "Footer Navigation", ItemsJson = JsonSerializer.Serialize(footerItems) }
        );
        await db.SaveChangesAsync();
    }

    // ── CMS Pages ────────────────────────────────────────────────────────────
    private static async Task SeedPagesAsync(AppDbContext db)
    {
        if (await db.CmsPages.AnyAsync()) return;
        var aboutBlocks = new object[]
        {
            new { type = "heading", props = new { text = "About Tricon" } },
            new { type = "paragraph", props = new { text = "Tricon is your one-stop shop for quality products at great prices." } },
        };
        var contactBlocks = new object[]
        {
            new { type = "heading", props = new { text = "Contact Us" } },
            new { type = "paragraph", props = new { text = "Email: support@tricon.com | Phone: +1 (555) 000-0000" } },
        };
        await db.CmsPages.AddRangeAsync(
            new CmsPage { Slug = "about", Title = "About Us", MetaDescription = "About Tricon", ContentJson = JsonSerializer.Serialize(aboutBlocks) },
            new CmsPage { Slug = "contact", Title = "Contact", MetaDescription = "Contact Tricon", ContentJson = JsonSerializer.Serialize(contactBlocks) },
            new CmsPage { Slug = "faq", Title = "FAQ", MetaDescription = "Frequently asked questions", ContentJson = JsonSerializer.Serialize(new object[]{ new { type = "paragraph", props = new { text = "Coming soon." } } }) },
            new CmsPage { Slug = "privacy", Title = "Privacy Policy", MetaDescription = "Privacy policy", ContentJson = JsonSerializer.Serialize(new object[]{ new { type = "paragraph", props = new { text = "Your privacy matters." } } }) }
        );
        await db.SaveChangesAsync();
    }

    // ── Helper ───────────────────────────────────────────────────────────────
    private static string J(params string[] values) =>
        JsonSerializer.Serialize(values);

    private static string Slugify(string title)
    {
        var slug = title.ToLower()
            .Replace("'", "").Replace("’", "")
            .Replace("&", "and");
        slug = System.Text.RegularExpressions.Regex.Replace(slug, @"[^a-z0-9]+", "-");
        return slug.Trim('-');
    }
}
