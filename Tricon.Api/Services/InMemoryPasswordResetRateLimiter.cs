using System.Security.Cryptography;
using System.Text;

namespace Tricon.Api.Services;

public interface IPasswordResetRateLimiter
{
    bool TryAcquire(string key, int limit, int windowMinutes, out int retryAfterSeconds);
}

public sealed class InMemoryPasswordResetRateLimiter : IPasswordResetRateLimiter
{
    private readonly object _gate = new();
    private readonly Dictionary<string, Window> _windows = new();
    private readonly TimeProvider _time;

    public InMemoryPasswordResetRateLimiter(TimeProvider time)
    {
        _time = time;
    }

    public bool TryAcquire(string key, int limit, int windowMinutes, out int retryAfterSeconds)
    {
        retryAfterSeconds = 0;
        if (limit <= 0 || windowMinutes <= 0)
        {
            return false;
        }

        var window = TimeSpan.FromMinutes(windowMinutes);
        var now = _time.GetUtcNow();

        lock (_gate)
        {
            if (_windows.Count > 10000)
            {
                var cutoff = now - window;
                foreach (var item in _windows.Where(w => w.Value.Start < cutoff).ToList())
                {
                    _windows.Remove(item.Key);
                }
            }

            if (!_windows.TryGetValue(key, out var windowState))
            {
                windowState = new Window(now, 0);
                _windows[key] = windowState;
            }

            if (now - windowState.Start >= window)
            {
                windowState.Start = now;
                windowState.Count = 0;
            }

            if (windowState.Count >= limit)
            {
                var retry = window - (now - windowState.Start);
                retryAfterSeconds = (int)Math.Ceiling(retry.TotalSeconds);
                if (retryAfterSeconds < 1) retryAfterSeconds = 1;
                return false;
            }

            windowState.Count++;
            return true;
        }
    }

    private sealed class Window
    {
        public DateTimeOffset Start;
        public int Count;

        public Window(DateTimeOffset start, int count)
        {
            Start = start;
            Count = count;
        }
    }
}