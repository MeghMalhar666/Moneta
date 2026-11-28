import { useQuery } from '@tanstack/react-query';
import { dataAdapter } from '../data';
import type { EntryPhoto } from '../../types/moneta';

export function usePhotoUrls(photos: EntryPhoto[]) {
  const key = photos.map((p) => p.id).join(',');
  return useQuery({
    queryKey: ['photos', key],
    queryFn: () => dataAdapter.getPhotoUrls(photos),
    enabled: photos.length > 0,
    staleTime: 50 * 60 * 1000, // 50 minutes (signed URLs valid 60 minutes)
  });
}
