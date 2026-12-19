import { TabBar } from "@/components/shell/TabBar";

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex flex-1 flex-col pb-28">{children}</div>
      <TabBar />
    </>
  );
}
