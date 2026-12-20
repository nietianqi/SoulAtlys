import { TabBar } from "@/components/shell/TabBar";

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="tab-frame">
      <div className="tab-body flex flex-1 flex-col">{children}</div>
      <TabBar />
    </div>
  );
}
