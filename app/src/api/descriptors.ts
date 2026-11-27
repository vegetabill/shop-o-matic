import apiClient from './client';
import { Descriptor, CreateDescriptorPayload, UpdateDescriptorPayload } from '../types';

export async function fetchDescriptors(householdId: number): Promise<Descriptor[]> {
  return apiClient.get<Descriptor[]>(`/households/${householdId}/descriptors`);
}

export async function createDescriptor(
  householdId: number,
  payload: CreateDescriptorPayload,
): Promise<Descriptor> {
  return apiClient.post<Descriptor>(`/households/${householdId}/descriptors`, payload);
}

export async function updateDescriptor(
  householdId: number,
  descriptorId: number,
  payload: UpdateDescriptorPayload,
): Promise<Descriptor> {
  return apiClient.put<Descriptor>(
    `/households/${householdId}/descriptors/${descriptorId}`,
    payload,
  );
}

export async function deleteDescriptor(
  householdId: number,
  descriptorId: number,
): Promise<void> {
  return apiClient.delete<void>(`/households/${householdId}/descriptors/${descriptorId}`);
}
