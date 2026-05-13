import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";

export default function EmailTemplatesPage() {
  const templates = [
    { id: "assignment-issued", name: "Assignment Issued", description: "Sent to employee when a new laptop is assigned." },
    { id: "return-confirmation", name: "Return Confirmation", description: "Sent to employee when they return a laptop." },
    { id: "repair-dispatched", name: "Repair Dispatched", description: "Internal alert when a laptop is sent to ZEN." },
    { id: "warranty-expiry", name: "Warranty Expiry Alert", description: "Automated alert for upcoming warranty expirations." },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/settings">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Email Templates</h1>
          <p className="text-muted-foreground">
            Manage HTML templates for Phase 2 automations.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((tpl) => (
          <Card key={tpl.id}>
            <CardHeader>
              <div className="flex items-center gap-2 mb-1">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <CardTitle className="text-lg">{tpl.name}</CardTitle>
              </div>
              <CardDescription>{tpl.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full">Edit Template</Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
