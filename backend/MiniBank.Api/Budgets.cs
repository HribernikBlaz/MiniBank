using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using static MiniBank.Api.MvpWrite;

namespace MiniBank.Api;

internal static class Budgets
{
    public static void MapBudgets(this WebApplication app)
    {
        var budget = app.MapGroup("/api/groups/{groupId:guid}/budget").RequireAuthorization(p => p.RequireRole("CLIENT"));
        budget.MapGet("", Show);
        budget.MapPost("", Set);
    }

    private static async Task<IResult> Show(Guid groupId, ClaimsPrincipal user, BankDb db)
    {
        if (!await Groups.IsMember(db, groupId, Id(user)))
            return Results.NotFound();

        var group = await db.Groups.AsNoTracking().SingleAsync(g => g.Id == groupId);
        if (group.BudgetAmount is not { } amount)
            return Results.Ok(new { budget = (object?)null });

        var expenses = await db.Expenses
            .Where(x => x.GroupId == groupId && x.Status == Expenses.Confirmed
                && x.Date >= group.BudgetFrom && x.Date <= group.BudgetTo)
            .Select(x => new { x.Category, x.Total })
            .ToListAsync();

        // Seštevek v pomnilniku, ker SQLite ne zna sešteti decimal.
        var spent = expenses.Sum(x => x.Total);
        var categories = expenses.GroupBy(x => x.Category)
            .OrderBy(x => x.Key)
            .Select(x => new { category = x.Key, amount = Money(x.Sum(e => e.Total)) });

        return Results.Ok(new
        {
            budget = new
            {
                amount = Money(amount), from = group.BudgetFrom, to = group.BudgetTo,
                spent = Money(spent),
                percent = Math.Round(spent * 100 / amount, 1, MidpointRounding.AwayFromZero),
                remaining = Money(Math.Max(amount - spent, 0)),
                exceeded = Money(Math.Max(spent - amount, 0)),
                categories
            }
        });
    }

    private static Task<IResult> Set(Guid groupId, BudgetInput input, ClaimsPrincipal user, BankDb db)
    {
        if (!Amount(input.Amount, out var amount) || amount <= 0
            || !Export.Date(input.From, out var from) || !Export.Date(input.To, out var to) || from > to)
            return Task.FromResult(Error(400, "Vnesite pozitiven znesek z največ dvema decimalkama in veljavno obdobje."));

        return Run(db, async () =>
        {
            if (!await HasAccess(db, user, "CLIENT"))
                return Results.Unauthorized();

            var owner = Id(user);
            if (!await Groups.IsMember(db, groupId, owner))
                return Results.NotFound();

            var group = await db.Groups.SingleAsync(g => g.Id == groupId);
            if (group.OrganizerId != owner)
                return Results.Forbid();

            group.BudgetAmount = amount;
            group.BudgetFrom = from;
            group.BudgetTo = to;
            return Results.NoContent();
        });
    }
}

internal record BudgetInput(string? Amount, string? From, string? To);
