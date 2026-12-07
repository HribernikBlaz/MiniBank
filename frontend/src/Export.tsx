import { useState, type FormEvent } from 'react';
import { apiFile } from './api';
import { message } from './Banking';

export function ExportPanel({ groupId }: { groupId: string }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const query = new URLSearchParams({ from: String(fields.get('from')), to: String(fields.get('to')) });

    // Vnos je v krajevnem času, strežnik pričakuje UTC.
    const until = String(fields.get('until'));
    if (until)
      query.set('until', new Date(until).toISOString());

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const file = await apiFile(`/groups/${groupId}/export?${query}`);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file.blob);
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(link.href);

      setNotice(`Datoteka ${file.name} je pripravljena.`);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return <section>
    <h2>Izvoz obračuna</h2>
    <p>Potrjeni stroški izbranega obdobja z deleži in povračili v datoteki CSV.</p>
    <form onSubmit={download}>
      <div className="form-grid">
        <label>Stroški od<input name="from" type="date" required/></label>
        <label>Stroški do<input name="to" type="date" required/></label>
        <label>Plačila do (prazno = zdaj)<input name="until" type="datetime-local"/></label>
      </div>
      <button disabled={busy}>Izvozi CSV</button>
    </form>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}
