namespace MiniBank.Api;

// Namerno slaba koda za prikaz padca joba megalinter.
internal static class Demo
{
    public static int Shortcut(int value)
    {
        var unused = value + 1;
        try
        {
            return Unfinished();
        }
        catch (Exception)
        {
        }

        return 0;
    }

    private static int Unfinished() => throw new NotImplementedException();
}
