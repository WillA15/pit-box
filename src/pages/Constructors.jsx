import { useParams } from 'react-router-dom';
import { useSeason } from '../lib/useSeason.js';
import { Loading, LoadError } from '../components/Status.jsx';
import ConstructorPicker from './ConstructorPicker.jsx';
import ConstructorProfile from './ConstructorProfile.jsx';

export default function Constructors() {
  const { teamId } = useParams();
  const { data: season, error, loading } = useSeason();
  if (loading) return <section className="page"><h1>Constructors</h1><Loading /></section>;
  if (error) return <section className="page"><h1>Constructors</h1><LoadError error={error} /></section>;
  return teamId ? <ConstructorProfile season={season} teamId={teamId} /> : <ConstructorPicker season={season} />;
}
