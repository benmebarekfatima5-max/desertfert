import { destroySession } from "@/lib/auth";
import { apiOk } from "@/lib/http";

export async function POST() {
  await destroySession();
  return apiOk({ loggedOut: true });
}
