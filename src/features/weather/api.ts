import axiosApi from '@/shared/api/http';
import type { Sigmet } from './model/sigmet';

/** The weather warnings in and near Indonesia that have not ended. */
export async function fetchSigmets(): Promise<Sigmet[]> {
  const { data } = await axiosApi.get<Sigmet[]>('/sigmets');
  return data;
}
