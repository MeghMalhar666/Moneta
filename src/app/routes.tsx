import { Navigate, Route, Routes } from 'react-router-dom';
import { CaptureScreen } from '../features/capture/CaptureScreen';
import { DayScreen } from '../features/day/DayScreen';
import { PalaceCanvas } from '../features/palace/PalaceCanvas';
import { PalaceListScreen } from '../features/palace/PalaceListScreen';
import { SearchScreen } from '../features/search/SearchScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { TagDetailScreen } from '../features/tags/TagDetailScreen';
import { TagListScreen } from '../features/tags/TagListScreen';
import { localDate } from '../lib/dates';
import { Layout } from './Layout';
import { Onboarding } from './Onboarding';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<CaptureScreen />} />
        <Route path="/day" element={<Navigate to={`/day/${localDate(new Date())}`} replace />} />
        <Route path="/day/:date" element={<DayScreen />} />
        <Route path="/search" element={<SearchScreen />} />
        <Route path="/tags" element={<TagListScreen />} />
        <Route path="/tags/:id" element={<TagDetailScreen />} />
        <Route path="/palaces" element={<PalaceListScreen />} />
        <Route path="/palaces/:id" element={<PalaceCanvas />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/onboarding" element={<Onboarding />} />
      </Route>
    </Routes>
  );
}
