import { SpreadsheetEditor } from "@/components/SpreadsheetEditor";

type Props = {
  params: {
    id: string;
  };
};

export default function DocPage({ params }: Props) {
  return <SpreadsheetEditor docId={params.id} />;
}
