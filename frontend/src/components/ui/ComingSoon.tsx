import PageHeader from './PageHeader';

export default function ComingSoon({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <p className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-sub">This page is not built yet.</p>
    </>
  );
}
