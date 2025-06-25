import CustomerDetails from '@/components/CustomerDetails';

export default function CustomerDetailPage({ params }: { params: { id: string } }) {
  return (
    <CustomerDetails customerId={params.id} />
  );
}
