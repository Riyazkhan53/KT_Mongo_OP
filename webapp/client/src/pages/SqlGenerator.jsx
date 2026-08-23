import React from 'react';
import { FileCode } from 'lucide-react';
import SqlQueryGenerator from '../components/tools/SqlQueryGenerator';

export default function SqlGenerator() {
  return (
    <div className='p-8 max-w-7xl'>
      <div className='mb-6'>
        <h2 className='text-2xl font-bold text-gray-900 flex items-center gap-2'>
          <FileCode className='w-6 h-6 text-emerald-600' /> SQL Query Generator
        </h2>
        <p className='text-gray-500 mt-1'>Generate SQL queries for form operations</p>
      </div>
      <SqlQueryGenerator />
    </div>
  );
}
