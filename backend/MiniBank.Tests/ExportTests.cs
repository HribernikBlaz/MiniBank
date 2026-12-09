using System.Net;
using System.Net.Http.Json;
using System.Text;
using Microsoft.AspNetCore.Identity;
using MiniBank.Api;
using Xunit;
using static MiniBank.Tests.MvpTests;

namespace MiniBank.Tests;

public class ExportTests
{
    private const string Header = "Strošek;Datum;Plačnik;Udeleženec;Delež;Povrnjeno;Odprto";
    private const string Period = "from=2026-01-01&to=2026-01-31";

    [Fact]
    public async Task US15_Export_shows_shares_and_reimbursements_until_cutoff()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        using var bor = app.CreateClient();
        using var cene = app.CreateClient();
        using var employee = app.CreateClient();
        await app.Login(ana);
        await app.Login(employee, "employee");
        await AddClient(app, "cene");
        var borId = await LoginId(app, bor, "empty");
        var ceneId = await LoginId(app, cene, "cene");
        var group = await CreateGroup(ana);
        await Join(ana, bor, group, "empty");
        await Join(ana, cene, group, "cene");
        await Edit(app, async db => (await db.Accounts.FindAsync(app.OtherAccountId))!.Balance = 1000);

        var dinner = await CreateExpense(ana, group, app, "Večerja", "2026-01-10", "90.00",
            (app.AnaId, null), (borId, null), (ceneId, null));
        await Confirm(ana, group, dinner, bor, cene);
        var rent = await CreateExpense(ana, group, app, "Najem", "2026-01-11", "680.00",
            (app.AnaId, "30.00"), (borId, "650.00"));
        await Confirm(ana, group, rent, bor);

        var small = await Pay(app, bor, group, "30,00");
        var large = await Pay(app, bor, group, "650,00");
        await SetExecuted(app, small, new DateTime(2026, 2, 1, 12, 0, 0, DateTimeKind.Utc));

        var before = await Lines(ana, group, Period + "&until=2026-02-01T11:59:59Z");
        Assert.Equal(
        [
            Header,
            "Večerja;2026-01-10;ana;ana;30,00;0,00;0,00",
            "Večerja;2026-01-10;ana;cene;30,00;0,00;30,00",
            "Večerja;2026-01-10;ana;empty;30,00;0,00;30,00",
            "Najem;2026-01-11;ana;ana;30,00;0,00;0,00",
            "Najem;2026-01-11;ana;empty;650,00;0,00;650,00"
        ], before);

        var at = await Lines(bor, group, Period + "&until=2026-02-01T12:00:00.000Z");
        Assert.Contains("Večerja;2026-01-10;ana;empty;30,00;30,00;0,00", at);
        Assert.Contains("Najem;2026-01-11;ana;empty;650,00;0,00;650,00", at);

        (await employee.PostAsJsonAsync($"/api/review/transfers/{large}/decision", new { approve = true })).EnsureSuccessStatusCode();
        await SetExecuted(app, large, new DateTime(2026, 2, 3, 12, 0, 0, DateTimeKind.Utc));
        Assert.Contains("Najem;2026-01-11;ana;empty;650,00;0,00;650,00", await Lines(ana, group, Period + "&until=2026-02-02T00:00:00Z"));

        var now = await Lines(ana, group, Period);
        Assert.Contains("Najem;2026-01-11;ana;empty;650,00;650,00;0,00", now);
        var text = string.Join('\n', now);
        Assert.DoesNotContain("MB-", text);
        Assert.DoesNotContain("@minibank.test", text);
        Assert.DoesNotContain(app.AnaId.ToString(), text);
    }

    [Fact]
    public async Task US15_Export_includes_only_confirmed_expenses_in_period()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        using var bor = app.CreateClient();
        await app.Login(ana);
        var borId = await LoginId(app, bor, "empty");
        var group = await CreateGroup(ana);
        await Join(ana, bor, group, "empty");

        foreach (var day in new[] { "2026-01-09", "2026-01-10", "2026-01-20", "2026-01-21" })
        {
            var expense = await CreateExpense(ana, group, app, "Dan " + day, day, "10.00", (app.AnaId, null), (borId, null));
            await Confirm(ana, group, expense, bor);
        }
        await CreateExpense(ana, group, app, "Osnutek", "2026-01-15", "10.00", (app.AnaId, null), (borId, null));
        var pending = await CreateExpense(ana, group, app, "Nepotrjen", "2026-01-15", "10.00", (app.AnaId, null), (borId, null));
        await Confirm(ana, group, pending);

        var lines = await Lines(ana, group, "from=2026-01-10&to=2026-01-20");
        Assert.Equal(["Dan 2026-01-10", "Dan 2026-01-10", "Dan 2026-01-20", "Dan 2026-01-20"],
            lines.Skip(1).Select(line => line.Split(';')[0]));

        var empty = await ana.GetAsync($"/api/groups/{group}/export?from=2025-01-01&to=2025-01-31");
        Assert.Equal("text/csv", empty.Content.Headers.ContentType!.MediaType);
        Assert.Equal("obracun-2025-01-01-2025-01-31.csv", empty.Content.Headers.ContentDisposition!.FileName);
        var bytes = await empty.Content.ReadAsByteArrayAsync();
        byte[] expected = [.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(Header + "\r\n")];
        Assert.Equal(expected, bytes);
    }

    [Fact]
    public async Task US15_Export_rejects_invalid_period_and_cutoff()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        await app.Login(ana);
        var group = await CreateGroup(ana);
        var future = DateTime.UtcNow.AddHours(1).ToString("yyyy-MM-dd'T'HH:mm:ss'Z'");

        foreach (var query in new[]
        {
            "", "from=2026-01-01", "to=2026-01-31", "from=2026-13-01&to=2026-12-31", "from=1.1.2026&to=2026-01-31",
            "from=2026-02-01&to=2026-01-31", Period + "&until=" + future, Period + "&until=vceraj",
            Period + "&until=2026-01-31T12:00:00"
        })
        {
            var response = await ana.GetAsync($"/api/groups/{group}/export?{query}");
            Assert.True(response.StatusCode == HttpStatusCode.BadRequest, query);
            Assert.Equal("application/json", response.Content.Headers.ContentType!.MediaType);
        }
    }

    [Fact]
    public async Task US15_Export_is_limited_to_members()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        using var bor = app.CreateClient();
        using var other = app.CreateClient();
        await app.Login(ana);
        var group = await CreateGroup(ana);
        var path = $"/api/groups/{group}/export?{Period}";

        Assert.Equal(HttpStatusCode.Unauthorized, (await other.GetAsync(path)).StatusCode);
        foreach (var role in new[] { "employee", "admin" })
        {
            using var staff = app.CreateClient();
            await app.Login(staff, role);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync(path)).StatusCode);
        }

        await app.Login(bor, "empty");
        Assert.Equal(HttpStatusCode.NotFound, (await bor.GetAsync(path)).StatusCode);
        (await ana.PostAsJsonAsync($"/api/groups/{group}/invite", new { email = "empty@minibank.test" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NotFound, (await bor.GetAsync(path)).StatusCode);
        (await bor.PostAsJsonAsync($"/api/groups/{group}/invitation", new { accept = true })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.OK, (await bor.GetAsync(path)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ana.GetAsync($"/api/groups/{Guid.NewGuid()}/export?{Period}")).StatusCode);
    }

    [Fact]
    public async Task US15_Export_keeps_text_and_neutralizes_formulas()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        using var bor = app.CreateClient();
        await app.Login(ana);
        var borId = await LoginId(app, bor, "empty");
        var group = await CreateGroup(ana);
        await Join(ana, bor, group, "empty");
        await Edit(app, async db => (await db.Users.FindAsync(borId))!.Name = "@Bor");

        foreach (var (title, day) in new[] { ("=1+1", "2026-01-01"), ("Žur; \"pri\" Čedi, šotor", "2026-01-02"), ("-5;x", "2026-01-03") })
        {
            var expense = await CreateExpense(ana, group, app, title, day, "10.00", (app.AnaId, null), (borId, null));
            await Confirm(ana, group, expense, bor);
        }

        var lines = await Lines(ana, group, Period);
        Assert.Contains("'=1+1;2026-01-01;ana;'@Bor;5,00;0,00;5,00", lines);
        Assert.Contains("\"Žur; \"\"pri\"\" Čedi, šotor\";2026-01-02;ana;ana;5,00;0,00;0,00", lines);
        Assert.Contains("\"'-5;x\";2026-01-03;ana;ana;5,00;0,00;0,00", lines);
    }

    internal static Task AddClient(BankFactory app, string name) => Edit(app, db =>
    {
        var user = new AppUser { Name = name, Email = $"{name}@minibank.test" };
        user.PasswordHash = new PasswordHasher<AppUser>().HashPassword(user, "Local-Test-Password");
        db.Users.Add(user);
        return Task.CompletedTask;
    });

    internal static async Task<Guid> CreateGroup(HttpClient organizer) =>
        await CreatedId(await organizer.PostAsJsonAsync("/api/groups", new { name = "Izlet" }));

    internal static async Task Join(HttpClient organizer, HttpClient member, Guid group, string name)
    {
        (await organizer.PostAsJsonAsync($"/api/groups/{group}/invite", new { email = $"{name}@minibank.test" })).EnsureSuccessStatusCode();
        (await member.PostAsJsonAsync($"/api/groups/{group}/invitation", new { accept = true })).EnsureSuccessStatusCode();
    }

    // Brez zneskov pri deležih se strošek razdeli enakomerno.
    internal static async Task<Guid> CreateExpense(HttpClient payer, Guid group, BankFactory app, string title, string date,
        string total, params (Guid User, string? Amount)[] shares) =>
        await CreatedId(await payer.PostAsJsonAsync($"/api/groups/{group}/expenses", new
        {
            title, category = "FOOD", date, total, accountId = app.AccountId, equal = shares[0].Amount is null,
            shares = shares.Select(s => new { userId = s.User, amount = s.Amount })
        }));

    internal static async Task Confirm(HttpClient payer, Guid group, Guid expense, params HttpClient[] participants)
    {
        var path = $"/api/groups/{group}/expenses/{expense}";
        (await payer.PostAsJsonAsync(path + "/submit", new { })).EnsureSuccessStatusCode();
        foreach (var participant in participants)
            (await participant.PostAsJsonAsync(path + "/decision", new { accept = true })).EnsureSuccessStatusCode();
    }

    internal static async Task<Guid> Pay(BankFactory app, HttpClient debtor, Guid group, string amount)
    {
        var path = $"/api/groups/{group}/obligations";
        var ledger = await debtor.GetFromJsonAsync<System.Text.Json.JsonElement>(path);
        var debt = ledger.GetProperty("items").EnumerateArray()
            .Single(item => item.GetProperty("amount").GetString() == amount.Replace(',', '.')).GetProperty("id").GetGuid();
        return await CreatedId(await Send(debtor, $"{path}/{debt}/pay", new { sourceAccountId = app.OtherAccountId }, Guid.NewGuid()));
    }

    private static Task SetExecuted(BankFactory app, Guid transfer, DateTime time) =>
        Edit(app, async db => (await db.Transfers.FindAsync(transfer))!.ExecutedAt = time);

    private static async Task<string[]> Lines(HttpClient client, Guid group, string query)
    {
        var response = await client.GetAsync($"/api/groups/{group}/export?{query}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync();
        return text.TrimStart('\uFEFF').Split("\r\n", StringSplitOptions.RemoveEmptyEntries);
    }
}
