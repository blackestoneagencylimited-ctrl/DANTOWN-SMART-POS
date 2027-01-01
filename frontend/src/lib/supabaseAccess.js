export async function hasPermission(supabase, permissionCode) {
  const { data, error } = await supabase.rpc("has_permission", {
    permission_code: permissionCode,
  });

  if (error) throw error;
  return data === true;
}

export async function hasAnyPermission(supabase, permissionCodes) {
  const results = await Promise.all(
    permissionCodes.map(async (permissionCode) => ({
      permissionCode,
      allowed: await hasPermission(supabase, permissionCode),
    }))
  );

  return results.filter((result) => result.allowed).map((result) => result.permissionCode);
}
