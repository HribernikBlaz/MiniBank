using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Xunit;
using static MiniBank.Tests.ExportTests;
using static MiniBank.Tests.MvpTests;

namespace MiniBank.Tests;

public class BudgetTests
{
    private static readonly object January = new { amount = "300.00", from = "2026-01-01", to = "2026-01-31" };

    [Fact]
    public async Task US11_Budget_counts_only_confirmed_expenses_in_period_by_category()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        using var bor = app.CreateClient();
        await app.Login(ana);
        var borId = await LoginId(app, bor, "empty");
        var group = await CreateGroup(ana);
        await Join(ana, bor, group, "empty");
        Assert.Equal(JsonValueKind.Null, (await Read(ana, group)).ValueKind);
        await SetBudget(ana, group, January);

        foreach (var (day, total, category) in new[]
        {
            ("2025-12-31", "10.00", "FOOD"), ("2026-01-01", "90.00", "FOOD"),
            ("2026-01-31", "60.00", "TRANSPORT"), ("2026-02-01", "10.00", "FOOD")
        })
        {
            var expense = await CreateExpense(ana, group, app, "Dan " + day, day, total, (app.AnaId, null), (borId, null));
            await Edit(app, async db => (await db.Expenses.FindAsync(expense))!.Category = category);
            await Confirm(ana, group, expense, bor);
        }
        await CreateExpense(ana, group, app, "Osnutek", "2026-01-15", "10.00", (app.AnaId, null), (borId, null));
        var pending = await CreateExpense(ana, group, app, "Nepotrjen", "2026-01-15", "10.00", (app.AnaId, null), (borId, null));
        await Confirm(ana, group, pending);
        await Pay(app, bor, group, "45,00");

        var budget = await Read(bor, group);
        Assert.Equal("300.00", budget.GetProperty("amount").GetString());
        Assert.Equal("2026-01-01", budget.GetProperty("from").GetString());
        Assert.Equal("2026-01-31", budget.GetProperty("to").GetString());
        Assert.Equal("150.00", budget.GetProperty("spent").GetString());
        Assert.Equal(50m, budget.GetProperty("percent").GetDecimal());
        Assert.Equal("150.00", budget.GetProperty("remaining").GetString());
        Assert.Equal("0.00", budget.GetProperty("exceeded").GetString());
        Assert.Equal(
            ["FOOD=90.00", "TRANSPORT=60.00"],
            budget.GetProperty("categories").EnumerateArray()
                .Select(x => $"{x.GetProperty("category").GetString()}={x.GetProperty("amount").GetString()}"));
    }

    [Fact]
    public async Task US11_Budget_reports_excess_without_blocking()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        using var bor = app.CreateClient();
        await app.Login(ana);
        var borId = await LoginId(app, bor, "empty");
        var group = await CreateGroup(ana);
        await Join(ana, bor, group, "empty");
        await SetBudget(ana, group, January);
        var expense = await CreateExpense(ana, group, app, "Koča", "2026-01-10", "320.00", (app.AnaId, null), (borId, null));
        await Confirm(ana, group, expense, bor);

        var budget = await Read(ana, group);
        Assert.Equal("20.00", budget.GetProperty("exceeded").GetString());
        Assert.Equal("0.00", budget.GetProperty("remaining").GetString());
        Assert.Equal(106.7m, budget.GetProperty("percent").GetDecimal());

        await CreateExpense(ana, group, app, "Še en", "2026-01-11", "10.00", (app.AnaId, null), (borId, null));
        await Pay(app, bor, group, "160,00");
    }

    [Fact]
    public async Task US11_Budget_rejects_invalid_input_and_keeps_previous()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        await app.Login(ana);
        var group = await CreateGroup(ana);
        await SetBudget(ana, group, January);

        foreach (var (amount, from, to) in new (string?, string?, string?)[]
        {
            (null, "2026-01-01", "2026-01-31"), ("0", "2026-01-01", "2026-01-31"), ("-1", "2026-01-01", "2026-01-31"),
            ("1.001", "2026-01-01", "2026-01-31"), ("abc", "2026-01-01", "2026-01-31"), ("10", null, "2026-01-31"),
            ("10", "2026-01-01", null), ("10", "1. 1. 2026", "2026-01-31"), ("10", "2026-02-01", "2026-01-31")
        })
        {
            var response = await ana.PostAsJsonAsync(Path(group), new { amount, from, to });
            Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{amount} {from} {to}: {response.StatusCode}");
            Assert.Contains("veljavno obdobje", await response.Content.ReadAsStringAsync());
        }

        Assert.Equal("300.00", (await Read(ana, group)).GetProperty("amount").GetString());
    }

    [Fact]
    public async Task US11_Budget_is_changed_only_by_organizer()
    {
        using var app = new BankFactory();
        using var ana = app.Start();
        using var bor = app.CreateClient();
        using var anonymous = app.CreateClient();
        using var employee = app.CreateClient();
        using var admin = app.CreateClient();
        await app.Login(ana);
        await app.Login(bor, "empty");
        await app.Login(employee, "employee");
        await app.Login(admin, "admin");
        await BankFactory.Csrf(anonymous);
        var group = await CreateGroup(ana);

        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(Path(group))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.PostAsJsonAsync(Path(group), January)).StatusCode);
        foreach (var staff in new[] { employee, admin })
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync(Path(group))).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await staff.PostAsJsonAsync(Path(group), January)).StatusCode);
        }

        // Nečlan, nato še povabljenec, ki povabila ni sprejel.
        foreach (var invite in new[] { false, true })
        {
            if (invite)
                (await ana.PostAsJsonAsync($"/api/groups/{group}/invite", new { email = "empty@minibank.test" })).EnsureSuccessStatusCode();

            Assert.Equal(HttpStatusCode.NotFound, (await bor.GetAsync(Path(group))).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await bor.PostAsJsonAsync(Path(group), January)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.NotFound, (await ana.GetAsync(Path(Guid.NewGuid()))).StatusCode);

        (await bor.PostAsJsonAsync($"/api/groups/{group}/invitation", new { accept = true })).EnsureSuccessStatusCode();
        await SetBudget(ana, group, January);
        await SetBudget(ana, group, January);
        var change = new { amount = "1.00", from = "2026-01-01", to = "2026-01-01" };
        Assert.Equal(HttpStatusCode.Forbidden, (await bor.PostAsJsonAsync(Path(group), change)).StatusCode);
        Assert.Equal("300.00", (await Read(bor, group)).GetProperty("amount").GetString());
    }

    [Fact]
    public async Task US11_Concurrent_budget_changes_stay_consistent()
    {
        if (Environment.GetEnvironmentVariable("MINIBANK_TEST_POSTGRES") is null)
            return;

        using var app = new BankFactory();
        using var first = app.Start();
        using var second = app.CreateClient();
        await app.Login(first);
        await app.Login(second);
        var group = await CreateGroup(first);

        var replies = await Task.WhenAll(
            first.PostAsJsonAsync(Path(group), January),
            second.PostAsJsonAsync(Path(group), new { amount = "500.00", from = "2026-02-01", to = "2026-02-28" }));

        Assert.All(replies, r => Assert.True(r.StatusCode is HttpStatusCode.NoContent or HttpStatusCode.Conflict, $"{r.StatusCode}"));
        var budget = await Read(first, group);
        var stored = $"{budget.GetProperty("amount")} {budget.GetProperty("from")} {budget.GetProperty("to")}";
        Assert.Contains(stored, new[] { "300.00 2026-01-01 2026-01-31", "500.00 2026-02-01 2026-02-28" });
    }

    private static string Path(Guid group) => $"/api/groups/{group}/budget";

    private static async Task SetBudget(HttpClient client, Guid group, object input) =>
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync(Path(group), input)).StatusCode);

    private static async Task<JsonElement> Read(HttpClient client, Guid group) =>
        (await client.GetFromJsonAsync<JsonElement>(Path(group))).GetProperty("budget");
}
