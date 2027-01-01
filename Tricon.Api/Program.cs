using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Tricon.Api.Data;
using Tricon.Api.Email;
using Tricon.Api.Models;
using Tricon.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// ── Database ─────────────────────────────────────────────────────────────────
builder.Services.AddDbContext<AppDbContext>(opt =>
    opt.UseSqlServer(builder.Configuration.GetConnectionString("Default")));

// ── Identity ─────────────────────────────────────────────────────────────────
builder.Services.AddIdentity<AppUser, IdentityRole>(opt =>
    {
        opt.Password.RequiredLength         = 6;
        opt.Password.RequireNonAlphanumeric = false;
        opt.Password.RequireUppercase       = false;
        opt.Password.RequireLowercase       = false;
        opt.Password.RequireDigit           = false;
        opt.User.RequireUniqueEmail         = true;
        opt.Lockout.MaxFailedAccessAttempts = 5;
        opt.Lockout.DefaultLockoutTimeSpan  = TimeSpan.FromMinutes(15);
    })
    .AddEntityFrameworkStores<AppDbContext>()
    .AddDefaultTokenProviders();

// ── JWT Authentication ────────────────────────────────────────────────────────
var jwtSection = builder.Configuration.GetSection("Jwt");
builder.Services.AddAuthentication(opt =>
    {
        opt.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        opt.DefaultChallengeScheme    = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(opt =>
    {
        opt.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer           = true,
            ValidateAudience         = true,
            ValidateLifetime         = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer              = jwtSection["Issuer"],
            ValidAudience            = jwtSection["Audience"],
            IssuerSigningKey         = new SymmetricSecurityKey(
                                           Encoding.UTF8.GetBytes(jwtSection["Key"]!)),
        };
    });

// ── CORS ──────────────────────────────────────────────────────────────────────
// Allow any localhost origin in Development so direct mode (VITE_API_URL set to
// the backend URL) works on any port, and the Vite proxy mode works too.
builder.Services.AddCors(opt => opt.AddPolicy("ViteDev", policy =>
    policy
        .SetIsOriginAllowed(origin =>
            origin != null &&
            (origin.StartsWith("http://localhost:") || origin.StartsWith("http://127.0.0.1:")))
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials()));

// ── Services ──────────────────────────────────────────────────────────────────
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<AuditService>();
builder.Services.AddScoped<TokenService>();
builder.Services.AddScoped<IPasswordResetRateLimiter, InMemoryPasswordResetRateLimiter>();
builder.Services.AddScoped<PasswordResetService>();
builder.Services.AddScoped<IPasswordResetService>(sp => sp.GetRequiredService<PasswordResetService>());
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection("Email"));
builder.Services.AddHttpClient();
builder.Services.Configure<ImageStorageOptions>(builder.Configuration.GetSection("ImageStorage"));
builder.Services.AddSingleton<IImageStorageService, FileSystemImageStorageService>();
builder.Services.AddSingleton<IEmailProvider, ResendEmailProvider>();
builder.Services.AddSingleton<IEmailProvider, SmtpEmailProvider>();
builder.Services.AddSingleton<IEmailService, EmailService>();
builder.Services.AddControllers();

// ── Swagger ───────────────────────────────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(opt =>
{
    opt.SwaggerDoc("v1", new OpenApiInfo { Title = "Tricon API", Version = "v1" });

    opt.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name         = "Authorization",
        Type         = SecuritySchemeType.Http,
        Scheme       = "Bearer",
        BearerFormat = "JWT",
        In           = ParameterLocation.Header,
        Description  = "Enter your JWT token (without the 'Bearer ' prefix)"
    });
    opt.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                    { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// ── Development error page (shows real startup errors instead of 500.30) ───────
if (app.Environment.IsDevelopment())
{
    app.UseDeveloperExceptionPage();
    app.UseSwagger();
    app.UseSwaggerUI(opt =>
    {
        opt.SwaggerEndpoint("/swagger/v1/swagger.json", "Tricon API v1");
        opt.RoutePrefix = "swagger";
    });
}
else
{
    app.UseExceptionHandler(errApp =>
    {
        errApp.Run(async ctx =>
        {
            ctx.Response.StatusCode = 500;
            ctx.Response.ContentType = "application/json";
            await ctx.Response.WriteAsJsonAsync(new { message = "An unexpected server error occurred. Please try again." });
        });
    });
}

// Security headers
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "SAMEORIGIN";
    ctx.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    ctx.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    await next();
});

// ── Migrate then seed (non-fatal: logs error but doesn't crash the app) ─────
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.MigrateAsync();
    }
    catch (Exception ex)
    {
        logger.LogWarning(ex, "Database.MigrateAsync skipped or failed (manual SQL migrations may already be applied).");
    }

    try
    {
        await DbSeeder.SeedAsync(scope.ServiceProvider);
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Database seeding failed — app will still start.");
    }
}

// ── Middleware pipeline ────────────────────────────────────────────────────────
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});
app.UseCors("ViteDev");

// Explicit CORS preflight (OPTIONS) handling so browsers never get 405
app.Use(async (context, next) =>
{
    if (context.Request.Method == "OPTIONS" &&
        context.Request.Headers.ContainsKey("Origin") &&
        context.Request.Headers.ContainsKey("Access-Control-Request-Method"))
    {
        var origin = context.Request.Headers["Origin"].ToString();
        var allowed = new[] { "http://localhost:5173", "http://localhost:3000", "http://localhost:4173" };
        if (allowed.Contains(origin))
        {
            context.Response.Headers["Access-Control-Allow-Origin"] = origin;
            context.Response.Headers["Access-Control-Allow-Methods"] = "GET,POST,PUT,DELETE,OPTIONS";
            context.Response.Headers["Access-Control-Allow-Headers"] = "Content-Type,Authorization";
            context.Response.Headers["Access-Control-Allow-Credentials"] = "true";
            context.Response.StatusCode = 200;
            return;
        }
    }
    await next();
});

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
