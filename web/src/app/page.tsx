import { Bots } from "@/components/bots";
import { Check } from "@/components/check";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Live } from "@/components/live";
import { Patterns } from "@/components/patterns";
import { StakePanel } from "@/components/stake";

export default function Home() {
  return (
    <div id="top">
      <Header />
      <main className="mx-auto max-w-[1240px] space-y-4 px-4 pb-16 sm:px-6">
        <Live />
        <Bots />
        <Patterns />
        <Check />
        <StakePanel />
      </main>
      <Footer />
    </div>
  );
}
