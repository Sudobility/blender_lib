import { createContext, useContext, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { BlenderApiClient } from '@sudobility/blender_client';

/**
 * react-query data hooks for blender_api, scoped to a BlenderApiClient provided
 * via context. State/sync live in the store + sync modules; these hooks are for
 * server-owned reads (scene list, scene, document pointer).
 */
const ClientContext = createContext<BlenderApiClient | null>(null);

export function BlenderClientProvider({
  client,
  children,
}: {
  client: BlenderApiClient;
  children: ReactNode;
}) {
  return (
    <ClientContext.Provider value={client}>{children}</ClientContext.Provider>
  );
}

export function useBlenderClient(): BlenderApiClient {
  const client = useContext(ClientContext);
  if (!client) {
    throw new Error(
      'useBlenderClient must be used within a BlenderClientProvider'
    );
  }
  return client;
}

export function useScenes() {
  const client = useBlenderClient();
  return useQuery({ queryKey: ['scenes'], queryFn: () => client.listScenes() });
}

export function useScene(id: string) {
  const client = useBlenderClient();
  return useQuery({
    queryKey: ['scene', id],
    queryFn: () => client.getScene(id),
    enabled: Boolean(id),
  });
}

export function useDocument(sceneId: string) {
  const client = useBlenderClient();
  return useQuery({
    queryKey: ['document', sceneId],
    queryFn: () => client.getDocument(sceneId),
    enabled: Boolean(sceneId),
  });
}
