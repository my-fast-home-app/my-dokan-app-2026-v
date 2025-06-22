import CustomerDetails from '@/components/CustomerDetails';
import Header from '@/components/Header';

export default function CustomerDetailPage({ params }: { params: { id: string } }) {
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main className="flex-1 container py-8">
        <CustomerDetails customerId={params.id} />
      </main>
    </div>
  );
}
