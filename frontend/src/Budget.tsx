import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api';
import { message, money } from './Banking';

type Budget = {
  amount: string; from: string; to: string; spent: string; percent: number;
  remaining: string; exceeded: string; categories: { category: string; amount: string }[];
};

export function BudgetPanel({ groupId, organizer, revision, categories }: {
  groupId: string; organizer: boolean; revision: number; categories: Record<string, string>;
}) {
  const [data, setData] = useState<{ budget: Budget | null }>();
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const path = `/groups/${groupId}/budget`;

  useEffect(() => {
    let current = true;
    api<{ budget: Budget | null }>(path)
      .then(value => {
        if (!current)
          return;

        setData(value);
        setLoadError('');
      })
      .catch(e => {
        if (current)
          setLoadError(message(e));
      });
    return () => { current = false; };
  }, [path, revision, version]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setNotice('');
    setSaveError('');
    try {
      await api(path, {
        amount: String(fields.get('amount')).trim().replace(',', '.'), from: fields.get('from'), to: fields.get('to'),
      });
      setNotice('Proračun je shranjen.');
    } catch (e) {
      setSaveError(message(e));
    } finally {
      setVersion(n => n + 1);
      setBusy(false);
    }
  }

  const budget = data?.budget;
  return <section>
    <h2>Proračun</h2>
    {loadError && <p role="alert" className="error">{loadError}</p>}
    {data && !budget && <p>Proračun še ni določen.</p>}
    {budget && <>
      <p>Obdobje {budget.from} – {budget.to} · Proračun <strong>{money(budget.amount)}</strong></p>
      <p>Poraba <strong>{money(budget.spent)}</strong> ({budget.percent.toLocaleString('sl-SI')} %)
        {Number(budget.exceeded) > 0
          ? <> · <strong className="error">Presežek {money(budget.exceeded)}</strong></>
          : <> · Preostanek {money(budget.remaining)}</>}
      </p>
      {budget.categories.length === 0
        ? <p>V obdobju ni potrjenih stroškov.</p>
        : <ul>{budget.categories.map(item => <li key={item.category}>
            {categories[item.category] ?? item.category} · {money(item.amount)}
          </li>)}</ul>}
    </>}
    {data && organizer && <form key={budget ? `${budget.amount}|${budget.from}|${budget.to}` : 'new'} onSubmit={save}>
      <div className="form-grid">
        <label>Proračun v EUR<input name="amount" inputMode="decimal" required maxLength={16} defaultValue={budget?.amount}/></label>
        <label>Od<input name="from" type="date" required defaultValue={budget?.from}/></label>
        <label>Do<input name="to" type="date" required defaultValue={budget?.to}/></label>
      </div>
      <button disabled={busy}>Shrani proračun</button>
    </form>}
    {notice && <p role="status">{notice}</p>}
    {saveError && <p role="alert" className="error">{saveError}</p>}
  </section>;
}
