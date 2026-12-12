import Approval from './sections/Approval';
import Architecture from './sections/Architecture';
import Compare from './sections/Compare';
import Cta from './sections/Cta';
import Demo from './sections/Demo';
import Faq from './sections/Faq';
import Hero from './sections/Hero';
import Observability from './sections/Observability';
import Platform from './sections/Platform';
import Policy from './sections/Policy';
import Pricing from './sections/Pricing';
import Problem from './sections/Problem';
import Rollout from './sections/Rollout';
import Stats from './sections/Stats';

export default function Home() {
  return (
    <>
      <Hero />
      <Stats />
      <Problem />
      <Platform />
      <Architecture />
      <Demo />
      <Approval />
      <Observability />
      <Rollout />
      <Policy />
      <Compare />
      <Pricing />
      <Faq />
      <Cta />
    </>
  );
}
