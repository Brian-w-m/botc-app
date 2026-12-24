type RoomRequestOptions = Omit<RequestInit, "body" | "headers"> & {
  body?: unknown;
};

export function roomRequest(
  code: string,
  token: string,
  path: string,
  { body, ...options }: RoomRequestOptions = {},
) {
  if (body === undefined)
    return fetch(`/api/rooms/${code}${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${token}` },
    });
  return fetch(`/api/rooms/${code}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}
