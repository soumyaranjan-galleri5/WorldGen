import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface FeatureCardProps {
  title: string;
  description: string;
  to: string;
  buttonLabel: string;
  variant?: "default" | "secondary";
}

export default function FeatureCard({ title, description, to, buttonLabel, variant = "default" }: FeatureCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <Link to={to}>
          <Button variant={variant} className="mt-4 w-full">{buttonLabel}</Button>
        </Link>
      </CardHeader>
    </Card>
  );
}
