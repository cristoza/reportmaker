import React from 'react'
import { ReportProvider } from './context/ReportContext'
import MainLayout from './MainLayout'
import './App.css'

export default function App() {
  return (
    <ReportProvider>
      <MainLayout />
    </ReportProvider>
  )
}
