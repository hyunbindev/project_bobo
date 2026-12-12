import { connection } from "next/server";

import { getRecapData } from "./recap-data";
import RecapStory from "./recap-story";

export default async function RecapPage() {
  await connection();
  const data = await getRecapData();
  return <RecapStory {...data} />;
}
