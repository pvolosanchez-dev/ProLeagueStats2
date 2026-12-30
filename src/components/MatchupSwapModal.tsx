import { useMemo, useState, FormEvent } from 'react';
import { ArrowLeftRight, CalendarDays } from 'lucide-react';
import { Match, Team } from '@/types';
import { Modal } from './Modal';
import { Spinner } from './StateFeedback';

type TeamSlot = 'home' | 'away';

interface MatchupSwapModalProps {
  match: Match;
  matches: Match[];
  teams: Team[];
  onClose: () => void;
  onSave: (otherMatchId: string, firstSlot: TeamSlot, secondSlot: TeamSlot) => Promise<void>;
}

export function MatchupSwapModal({
  match,
  matches,
  teams,
  onClose,
  onSave,
}: MatchupSwapModalProps) {
  const availableMatches = useMemo(
    () => matches.filter((item) =>
      item.id !== match.id &&
      item.leagueId === match.leagueId &&
      item.seasonId === match.seasonId &&
      item.phase === 'regular' &&
      match.phase === 'regular' &&
      item.round === match.round &&
      item.status !== 'finished' &&
      item.homeScore === null &&
      item.awayScore === null
    ).sort((a, b) => a.round - b.round || a.date.localeCompare(b.date)),
    [matches, match],
  );
  const [otherMatchId, setOtherMatchId] = useState(availableMatches[0]?.id ?? '');
  const [firstSlot, setFirstSlot] = useState<TeamSlot>('away');
  const [secondSlot, setSecondSlot] = useState<TeamSlot>('away');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otherMatch = availableMatches.find((item) => item.id === otherMatchId);
  const teamName = (id: string) => teams.find((team) => team.id === id)?.name ?? 'Equipo';
  const firstTeamId = firstSlot === 'home' ? match.homeTeamId : match.awayTeamId;
  const secondTeamId = otherMatch
    ? (secondSlot === 'home' ? otherMatch.homeTeamId : otherMatch.awayTeamId)
    : '';
  const previewFirstHome = firstSlot === 'home' ? secondTeamId : match.homeTeamId;
  const previewFirstAway = firstSlot === 'away' ? secondTeamId : match.awayTeamId;
  const previewSecondHome = otherMatch
    ? (secondSlot === 'home' ? firstTeamId : otherMatch.homeTeamId)
    : '';
  const previewSecondAway = otherMatch
    ? (secondSlot === 'away' ? firstTeamId : otherMatch.awayTeamId)
    : '';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!otherMatch) {
      setError('Selecciona otro partido de esta misma jornada para realizar el intercambio.');
      return;
    }
    if (firstTeamId === secondTeamId) {
      setError('Selecciona dos equipos diferentes para intercambiar.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave(otherMatch.id, firstSlot, secondSlot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo intercambiar el enfrentamiento.');
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Editar enfrentamientos"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary" disabled={submitting}>Cancelar</button>
          <button type="submit" form="matchup-swap-form" className="btn-primary" disabled={submitting || !otherMatch}>
            {submitting ? <Spinner /> : 'Guardar intercambio'}
          </button>
        </>
      }
    >
      <form id="matchup-swap-form" onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-neutral-500">
          Elige un equipo de otro partido de esta misma jornada. Los equipos se intercambiarán entre ambos partidos, así ninguno jugará dos veces en la jornada. Puedes repetir enfrentamientos que ya existan en otras jornadas.
        </p>
        {error && <div className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">{error}</div>}
        <div className="rounded-xl border border-neutral-200 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-neutral-500">Partido que estás editando · Jornada {match.round}</p>
          <p className="mb-2 text-sm font-semibold text-neutral-900">{teamName(match.homeTeamId)} vs. {teamName(match.awayTeamId)}</p>
          <label className="label" htmlFor="swap-first-slot">Equipo que quieres intercambiar</label>
          <select id="swap-first-slot" className="input" value={firstSlot} onChange={(event) => setFirstSlot(event.target.value as TeamSlot)} disabled={submitting}>
            <option value="home">{teamName(match.homeTeamId)} (local)</option>
            <option value="away">{teamName(match.awayTeamId)} (visitante)</option>
          </select>
        </div>
        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-blue-600">
          <ArrowLeftRight size={16} /> Intercambiar equipos
        </div>
        <div className="rounded-xl border border-neutral-200 p-4">
          <label className="label" htmlFor="swap-other-match">Otro partido de la jornada {match.round}</label>
          <select id="swap-other-match" className="input mb-3" value={otherMatchId} onChange={(event) => setOtherMatchId(event.target.value)} disabled={submitting}>
            {availableMatches.map((item) => (
              <option key={item.id} value={item.id}>{teamName(item.homeTeamId)} vs. {teamName(item.awayTeamId)}</option>
            ))}
          </select>
          {otherMatch ? (
            <>
              <label className="label" htmlFor="swap-second-slot">Equipo que se intercambiará</label>
              <select id="swap-second-slot" className="input" value={secondSlot} onChange={(event) => setSecondSlot(event.target.value as TeamSlot)} disabled={submitting}>
                <option value="home">{teamName(otherMatch.homeTeamId)} (local)</option>
                <option value="away">{teamName(otherMatch.awayTeamId)} (visitante)</option>
              </select>
            </>
          ) : (
            <p className="text-sm text-neutral-500">No hay otro partido pendiente en esta jornada para intercambiar equipos.</p>
          )}
        </div>
        {otherMatch && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
            <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-blue-700"><CalendarDays size={14} /> Vista previa del cambio</p>
            <p className="text-sm font-semibold text-neutral-900">Jornada {match.round}: {teamName(previewFirstHome)} vs. {teamName(previewFirstAway)}</p>
            <p className="mt-2 text-sm font-semibold text-neutral-900">Jornada {match.round}: {teamName(previewSecondHome)} vs. {teamName(previewSecondAway)}</p>
          </div>
        )}
      </form>
    </Modal>
  );
}
