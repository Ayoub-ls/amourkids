// Shared by the hosted function and direct server-side integrations.
export async function checkout(supa, payload) {
  if (payload) {
    const { data, error } = await supa.rpc("place_cod_order", { payload });
    if (error)
      return [
        error.message === "changed"
          ? 409
          : error.message === "rate_limit"
            ? 429
            : 503,
        {},
      ];
    return [201, { reference: data }];
  }
  const [products, zones] = await Promise.all([
    supa
      .from("products")
      .select(
        "id,topic,price,pair_price,min_age,max_age,title,description,tip,images,video",
      )
      .eq("active", true)
      .gt("stock", 0)
      .order("position"),
    supa
      .from("delivery_zones")
      .select("code,title,home,desk,quote_by_phone")
      .eq("active", true)
      .order("code"),
  ]);
  if (
    products.error ||
    zones.error ||
    !products.data.length ||
    !zones.data.length
  )
    throw Error();
  const media = supa.storage
    .from("amourkids")
    .getPublicUrl("story.webp")
    .data.publicUrl.slice(0, -10);
  return [
    200,
    {
      products: products.data,
      zones: zones.data,
      media,
      demo: false,
    },
  ];
}
