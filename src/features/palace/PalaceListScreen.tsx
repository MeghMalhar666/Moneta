import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { showToast } from '../../components/Toast';
import { dataAdapter } from '../../lib/data';
import { formatTime } from '../../lib/dates';
import { uuid } from '../../lib/ids';
import {
  useCreatePalace,
  useDeletePalace,
  usePalaces,
  useRestorePalace,
} from '../../lib/queries/palaces';
import { buildHomeTemplate } from './templates';

export function PalaceListScreen() {
  const navigate = useNavigate();
  const { data: palaces = [], isLoading } = usePalaces();
  const createPalace = useCreatePalace();
  const deletePalace = useDeletePalace();
  const restorePalace = useRestorePalace();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<'home' | 'blank'>('home');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim() || (template === 'home' ? 'Home' : 'New palace');
    const palaceId = uuid();
    if (template === 'home') {
      const tpl = buildHomeTemplate(palaceId);
      await createPalace.mutateAsync({
        palace: { id: palaceId, name: cleaned, description: 'Six rooms in walking order' },
        nodes: tpl.nodes,
        edges: tpl.edges,
      });
    } else {
      await createPalace.mutateAsync({
        palace: { id: palaceId, name: cleaned, description: null },
      });
    }
    setSheetOpen(false);
    setName('');
    navigate(`/palaces/${palaceId}`);
  };

  const handleDelete = async (id: string, palaceName: string) => {
    const snapshot = await dataAdapter.getPalace(id);
    await deletePalace.mutateAsync(id);
    if (snapshot) {
      showToast({
        message: `Deleted "${palaceName}"`,
        actionLabel: 'Undo',
        durationMs: 8_000,
        onAction: async () => {
          await restorePalace.mutateAsync(snapshot);
        },
      });
    }
  };

  return (
    <section className="mx-auto w-full max-w-[680px] space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rule)] pb-4">
        <div>
          <h1 className="font-serif-display m-0 text-[1.778rem] font-semibold text-[var(--ink)]">
            Memory palaces
          </h1>
          <p className="m-0 mt-1 text-[0.95rem] text-[var(--ink-muted)]">
            Place notes inside familiar rooms so you can walk through them in order.
          </p>
        </div>
        <Button
          variant="primary"
          icon={<Plus size={20} strokeWidth={1.75} />}
          onClick={() => setSheetOpen(true)}
        >
          New palace
        </Button>
      </header>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : palaces.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] p-8 text-center space-y-4">
          <p className="m-0 text-[1.05rem] text-[var(--ink-muted)]">
            No palaces yet. Start with the Home layout or draw your own place.
          </p>
          <Button
            variant="primary"
            icon={<Plus size={20} strokeWidth={1.75} />}
            onClick={() => setSheetOpen(true)}
          >
            Create your first palace
          </Button>
        </div>
      ) : (
        <ul className="m-0 list-none space-y-3 p-0">
          {palaces.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--rule)] bg-[var(--surface)] px-4 py-4"
            >
              <Link
                to={`/palaces/${p.id}`}
                className="flex flex-1 min-w-[200px] items-center gap-3 text-[var(--ink)] no-underline min-h-[48px]"
              >
                <MapPin size={22} strokeWidth={1.75} className="text-[var(--accent)] shrink-0" aria-hidden="true" />
                <div>
                  <div className="font-serif-display text-[1.25rem] font-semibold text-[var(--ink)]">
                    {p.name}
                  </div>
                  <div className="text-[0.89rem] text-[var(--ink-muted)] tabular-nums">
                    {p.node_count ?? 0} {(p.node_count ?? 0) === 1 ? 'place' : 'places'} · Updated{' '}
                    {new Date(p.updated_at).toLocaleDateString()} {formatTime(p.updated_at)}
                  </div>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => void handleDelete(p.id, p.name)}
                className="min-h-[48px] inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--rule)] bg-[var(--paper)] px-3.5 text-[0.9rem] font-medium text-[var(--danger)] cursor-pointer hover:border-[var(--danger)]"
              >
                <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Delete</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="New palace"
        maxWidthClass="max-w-[480px]"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-[0.95rem] font-medium text-[var(--ink)]">Palace name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              placeholder={template === 'home' ? 'Home' : 'My walk'}
              className="min-h-[48px] w-full rounded-[4px] border border-[var(--ink)] bg-[var(--paper)] px-3 text-[1rem] text-[var(--ink)]"
            />
          </label>

          <fieldset className="space-y-2 border-0 p-0">
            <legend className="text-[0.95rem] font-medium text-[var(--ink)]">Starting layout</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setTemplate('home')}
                aria-pressed={template === 'home'}
                className={`min-h-[64px] rounded-[8px] border p-3 text-left cursor-pointer ${
                  template === 'home'
                    ? 'border-2 border-[var(--accent)] bg-[var(--paper)]'
                    : 'border-[var(--rule)] bg-[var(--surface)]'
                }`}
              >
                <div className="font-semibold text-[var(--ink)]">Home template</div>
                <div className="text-[0.85rem] text-[var(--ink-muted)]">
                  6 rooms connected in order
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTemplate('blank')}
                aria-pressed={template === 'blank'}
                className={`min-h-[64px] rounded-[8px] border p-3 text-left cursor-pointer ${
                  template === 'blank'
                    ? 'border-2 border-[var(--accent)] bg-[var(--paper)]'
                    : 'border-[var(--rule)] bg-[var(--surface)]'
                }`}
              >
                <div className="font-semibold text-[var(--ink)]">Blank canvas</div>
                <div className="text-[0.85rem] text-[var(--ink-muted)]">
                  Add your own places
                </div>
              </button>
            </div>
          </fieldset>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create palace
            </Button>
          </div>
        </form>
      </Sheet>
    </section>
  );
}
