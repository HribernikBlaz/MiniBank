using System.Globalization;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using static MiniBank.Api.MvpWrite;

namespace MiniBank.Api;

internal static class Export
{
    public static void MapExport(this WebApplication app) =>
        app.MapGet("/api/groups/{groupId:guid}/export", Download).RequireAuthorization(p => p.RequireRole("CLIENT"));

    private static async Task<IResult> Download(Guid groupId, string? from, string? to, string? until, ClaimsPrincipal user, BankDb db)
    {
        if (!await Groups.IsMember(db, groupId, Id(user)))
            return Results.NotFound();

        if (!Date(from, out var first) || !Date(to, out var last) || first > last)
            return Error(400, "Izberite veljavno obdobje.");

        var now = DateTime.UtcNow;
        var cutoff = now;
        if (!string.IsNullOrEmpty(until) && (!Instant(until, out cutoff) || cutoff > now))
            return Error(400, "Presečni čas ni veljaven ali je v prihodnosti.");

        // Ena poizvedba, da sočasno plačilo ne da neskladnega posnetka.
        var rows = await (from expense in db.Expenses
                          where expense.GroupId == groupId && expense.Status == Expenses.Confirmed
                              && expense.Date >= first && expense.Date <= last
                          join share in db.Shares on expense.Id equals share.ExpenseId
                          join payer in db.Users on expense.PayerId equals payer.Id
                          join participant in db.Users on share.UserId equals participant.Id
                          join obligation in db.Obligations
                              on new { share.ExpenseId, DebtorId = share.UserId }
                              equals new { obligation.ExpenseId, obligation.DebtorId } into obligations
                          from debt in obligations.DefaultIfEmpty()
                          orderby expense.Date, expense.Title, expense.Id, participant.Name, participant.Id
                          select new
                          {
                              expense.Title, expense.Date, Payer = payer.Name, Participant = participant.Name, share.Value,
                              Owed = debt == null ? 0 : debt.Amount,
                              Paid = debt != null && db.Transfers.Any(t =>
                                  t.ObligationId == debt.Id && t.Status == Transfers.Executed && t.ExecutedAt <= cutoff)
                          }).ToListAsync();

        var csv = new StringBuilder("Strošek;Datum;Plačnik;Udeleženec;Delež;Povrnjeno;Odprto\r\n");
        foreach (var row in rows)
        {
            // shortcut: povrnjena je cela obveznost ali nič; ob delnih plačilih (US-09) nakazila sešteti.
            var repaid = row.Paid ? row.Owed : 0;

            csv.AppendJoin(';', Text(row.Title), Day(row.Date), Text(row.Payer), Text(row.Participant),
                Number(row.Value), Number(repaid), Number(row.Owed - repaid)).Append("\r\n");
        }

        // BOM, da Excel prebere šumnike.
        byte[] content = [.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(csv.ToString())];
        return Results.File(content, "text/csv; charset=utf-8", $"obracun-{Day(first)}-{Day(last)}.csv");
    }

    internal static bool Date(string? input, out DateOnly value) =>
        DateOnly.TryParseExact(input, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out value);

    private static bool Instant(string input, out DateTime value) =>
        DateTime.TryParseExact(input, "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF'Z'", CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out value);

    private static string Day(DateOnly value) => value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Number(decimal value) => Money(value).Replace('.', ',');

    private static string Text(string value)
    {
        // Preglednica takega začetka ne sme izvesti kot formulo.
        if (value.Length > 0 && "=+-@\t\r\n".Contains(value[0]))
            value = "'" + value;

        if (value.IndexOfAny([';', '"', '\r', '\n']) >= 0)
            value = $"\"{value.Replace("\"", "\"\"")}\"";

        return value;
    }
}
