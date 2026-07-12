import { useState, useEffect, useRef } from 'react';
import { 
  useListVehicles, 
  useReverseGeocode, 
  useCreateTripPlan,
  GeocodeResult,
  TripPlan
} from '@workspace/api-client-react';
import { LocationSearch } from '@/components/location-search';
import { RouteMap } from '@/components/route-map';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Zap, Clock, Route as RouteIcon, Info, AlertTriangle, ShieldCheck, MapPin, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';

function formatMinutes(mins: number) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function Home() {
  const { toast } = useToast();
  
  // App State
  const [hasPlan, setHasPlan] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  
  // Form State
  const [startLoc, setStartLoc] = useState<GeocodeResult | null>(null);
  const [destLoc, setDestLoc] = useState<GeocodeResult | null>(null);
  const [startLabel, setStartLabel] = useState<string>('');
  const [vehicleId, setVehicleId] = useState<string>('');
  const [batteryPercent, setBatteryPercent] = useState<number[]>([80]);
  
  // Advanced State
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [reserveBuffer, setReserveBuffer] = useState<number[]>([15]);
  const [targetCharge, setTargetCharge] = useState<number[]>([80]);
  
  // API Hooks
  const { data: vehicles, isLoading: vehiclesLoading } = useListVehicles();
  const createTrip = useCreateTripPlan();
  
  // Reverse Geocoding for auto-location
  const reverseGeocodeParams = startLoc ? { lat: startLoc.lat, lng: startLoc.lng } : null;
  
  // Auto Geolocation on mount
  const hasGeolocated = useRef(false);
  useEffect(() => {
    if (hasGeolocated.current) return;
    hasGeolocated.current = true;
    
    if ('geolocation' in navigator) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          
          // We can't call reverseGeocode imperatively easily from the generated hook without a query, 
          // but we can set the startLoc state which will trigger the reverse geocode hook below, 
          // or we can just fetch it manually if needed. Wait, we'll set the coordinates and let the hook fetch.
          // Wait, the API client exposes reverseGeocode as an async function too!
          import('@workspace/api-client-react').then(({ reverseGeocode }) => {
            reverseGeocode({ lat, lng })
              .then(res => {
                setStartLoc({ lat, lng, label: res.label });
                setStartLabel(res.label);
                setIsLocating(false);
              })
              .catch(() => {
                // fallback if geocode fails
                setStartLoc({ lat, lng, label: 'Current Location' });
                setStartLabel('Current Location');
                setIsLocating(false);
              });
          });
        },
        (error) => {
          console.warn('Geolocation denied or failed', error);
          setIsLocating(false);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    }
  }, []);

  const handlePlanTrip = () => {
    if (!startLoc || !destLoc || !vehicleId) {
      toast({
        title: 'Missing information',
        description: 'Please select a start location, destination, and vehicle.',
        variant: 'destructive',
      });
      return;
    }

    createTrip.mutate({
      data: {
        vehicleId,
        startLat: startLoc.lat,
        startLng: startLoc.lng,
        destLat: destLoc.lat,
        destLng: destLoc.lng,
        startBatteryPercent: batteryPercent[0],
        reserveBufferPercent: reserveBuffer[0],
        targetChargePercent: targetCharge[0]
      }
    }, {
      onSuccess: () => {
        setHasPlan(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      onError: (err) => {
        toast({
          title: 'Planning failed',
          description: err.data?.error || 'Unable to compute route. Please try different locations.',
          variant: 'destructive',
        });
      }
    });
  };

  const handleReset = () => {
    setHasPlan(false);
    createTrip.reset();
  };

  const plan = createTrip.data;

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/20">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card/80 backdrop-blur-md">
        <div className="container mx-auto max-w-4xl px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 text-primary font-semibold text-xl tracking-tight">
            <Zap className="h-6 w-6 fill-primary" />
            <span>Volt Route</span>
          </div>
          {hasPlan && (
            <Button variant="ghost" size="sm" onClick={handleReset} className="text-muted-foreground font-medium">
              New Plan
            </Button>
          )}
        </div>
      </header>

      <main className="container mx-auto max-w-4xl px-4 py-8 pb-20">
        
        <div className={`transition-all duration-700 ease-in-out ${hasPlan ? 'opacity-0 h-0 overflow-hidden pointer-events-none' : 'opacity-100'}`}>
          <div className="mb-10 text-center space-y-3">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
              Confident drives, <span className="text-primary">zero guesswork.</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Your electric co-pilot. We calculate the optimal charging stops based on your exact vehicle and live network data. Just drive.
            </p>
          </div>

          <Card className="shadow-lg border-border/60 bg-card/50 backdrop-blur-sm relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary/40 via-primary to-primary/40" />
            <CardHeader className="pb-4">
              <CardTitle className="text-2xl font-semibold flex items-center gap-2">
                <RouteIcon className="h-5 w-5 text-primary" />
                Plan your route
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2 relative">
                  <Label className="text-muted-foreground font-medium">Starting Point</Label>
                  <LocationSearch 
                    value={startLoc} 
                    onChange={(v) => {
                      setStartLoc(v);
                      if (v) setStartLabel(v.label);
                    }} 
                    placeholder="Where are you starting?"
                    allowGeolocation={true}
                    onGeolocate={() => {
                      setIsLocating(true);
                      navigator.geolocation.getCurrentPosition(
                        (position) => {
                          const lat = position.coords.latitude;
                          const lng = position.coords.longitude;
                          import('@workspace/api-client-react').then(({ reverseGeocode }) => {
                            reverseGeocode({ lat, lng }).then(res => {
                              setStartLoc({ lat, lng, label: res.label });
                              setStartLabel(res.label);
                              setIsLocating(false);
                            }).catch(() => {
                              setStartLoc({ lat, lng, label: 'Current Location' });
                              setStartLabel('Current Location');
                              setIsLocating(false);
                            });
                          });
                        },
                        () => setIsLocating(false)
                      );
                    }}
                    isGeolocating={isLocating}
                    startLabel={startLabel}
                  />
                  
                  {/* Decorative line connecting start and end */}
                  <div className="hidden md:block absolute top-10 left-[calc(100%+11px)] w-4 h-[2px] bg-border z-10" />
                </div>
                
                <div className="space-y-2">
                  <Label className="text-muted-foreground font-medium">Destination</Label>
                  <LocationSearch 
                    value={destLoc} 
                    onChange={setDestLoc} 
                    placeholder="Where to?" 
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-border/50">
                <div className="space-y-2">
                  <Label className="text-muted-foreground font-medium">Vehicle Model</Label>
                  <Select value={vehicleId} onValueChange={setVehicleId} disabled={vehiclesLoading}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder={vehiclesLoading ? "Loading vehicles..." : "Select your EV"} />
                    </SelectTrigger>
                    <SelectContent>
                      {vehicles?.map(v => (
                        <SelectItem key={v.id} value={v.id} className="py-2.5 cursor-pointer">
                          {v.make} {v.model} <span className="text-muted-foreground ml-1">({v.batteryCapacityKwh}kWh)</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <Label className="text-muted-foreground font-medium">Current Battery</Label>
                    <span className="font-mono text-primary font-medium text-lg">{batteryPercent[0]}%</span>
                  </div>
                  <Slider 
                    value={batteryPercent} 
                    onValueChange={setBatteryPercent} 
                    min={1} 
                    max={100} 
                    step={1}
                    className="py-2"
                  />
                </div>
              </div>

              <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced} className="pt-2">
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="flex items-center gap-2 text-muted-foreground p-0 h-auto hover:bg-transparent hover:text-foreground">
                    {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    Advanced Settings
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="animate-in fade-in slide-in-from-top-4 duration-300 mt-6 grid md:grid-cols-2 gap-6 p-4 rounded-lg bg-muted/30 border border-border/50">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <Label className="text-muted-foreground flex items-center gap-1.5">
                        Arrival Buffer 
                        <Info className="h-3.5 w-3.5 text-muted-foreground/70" />
                      </Label>
                      <span className="font-mono text-foreground font-medium">{reserveBuffer[0]}%</span>
                    </div>
                    <Slider value={reserveBuffer} onValueChange={setReserveBuffer} min={5} max={40} step={1} />
                    <p className="text-xs text-muted-foreground">Minimum charge upon reaching chargers or destination.</p>
                  </div>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <Label className="text-muted-foreground flex items-center gap-1.5">
                        Target Charge 
                        <Info className="h-3.5 w-3.5 text-muted-foreground/70" />
                      </Label>
                      <span className="font-mono text-foreground font-medium">{targetCharge[0]}%</span>
                    </div>
                    <Slider value={targetCharge} onValueChange={setTargetCharge} min={50} max={100} step={1} />
                    <p className="text-xs text-muted-foreground">Charge up to this level at fast chargers (speeds drop above 80%).</p>
                  </div>
                </CollapsibleContent>
              </Collapsible>

            </CardContent>
            <CardFooter className="pt-2 pb-6 px-6 bg-card">
              <Button 
                className="w-full h-12 text-lg font-medium shadow-md transition-all" 
                onClick={handlePlanTrip}
                disabled={createTrip.isPending || !startLoc || !destLoc || !vehicleId}
              >
                {createTrip.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Calculating Optimal Route...
                  </>
                ) : (
                  <>
                    Generate Trip Plan
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </div>

        {/* RESULT STATE */}
        <div className={`transition-all duration-700 ease-in-out ${hasPlan && plan ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 hidden pointer-events-none'}`}>
          {plan && (
            <div className="space-y-8">
              
              <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-end">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight text-foreground">Your Trip Plan</h2>
                  <p className="text-muted-foreground mt-1 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Optimized for {plan.vehicle.make} {plan.vehicle.model}
                  </p>
                </div>
                <div className="bg-primary/10 text-primary border border-primary/20 px-4 py-2 rounded-full font-semibold flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  {formatMinutes(plan.totalTripMinutes)} total time
                </div>
              </div>

              {plan.warnings && plan.warnings.length > 0 && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-4 flex gap-3 items-start">
                  <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="font-semibold text-destructive">Route Warnings</h4>
                    <ul className="text-sm text-destructive/90 list-disc list-inside pl-1 space-y-1">
                      {plan.warnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="bg-card/50">
                  <CardContent className="p-4 text-center">
                    <p className="text-sm text-muted-foreground font-medium mb-1">Total Distance</p>
                    <p className="text-2xl font-bold text-foreground font-mono">{plan.totalDistanceKm.toFixed(0)} <span className="text-sm text-muted-foreground font-sans">km</span></p>
                  </CardContent>
                </Card>
                <Card className="bg-card/50">
                  <CardContent className="p-4 text-center">
                    <p className="text-sm text-muted-foreground font-medium mb-1">Driving Time</p>
                    <p className="text-2xl font-bold text-foreground font-mono">{formatMinutes(plan.totalDrivingMinutes)}</p>
                  </CardContent>
                </Card>
                <Card className="bg-card/50">
                  <CardContent className="p-4 text-center">
                    <p className="text-sm text-muted-foreground font-medium mb-1">Charging Time</p>
                    <p className="text-2xl font-bold text-primary font-mono">{formatMinutes(plan.totalChargingMinutes)}</p>
                  </CardContent>
                </Card>
                <Card className="bg-card/50">
                  <CardContent className="p-4 text-center">
                    <p className="text-sm text-muted-foreground font-medium mb-1">Stops Required</p>
                    <p className="text-2xl font-bold text-foreground font-mono">{plan.numberOfChargingStops}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="rounded-xl overflow-hidden shadow-lg border border-border">
                <RouteMap plan={plan} />
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold">Itinerary</h3>
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-md border border-border/50">
                    <Info className="h-3.5 w-3.5" />
                    Live queue length not available. Status shows network reported operational state.
                  </div>
                </div>

                <div className="relative pl-6 md:pl-8 space-y-8 before:absolute before:inset-0 before:ml-[11px] md:before:ml-[15px] before:-translate-x-px md:before:-translate-x-px before:h-full before:w-0.5 before:bg-border/60">
                  
                  {/* Start Point */}
                  <div className="relative">
                    <div className="absolute -left-6 md:-left-8 mt-1.5 w-3 h-3 rounded-full bg-green-500 ring-4 ring-background z-10" />
                    <Card className="border-border/50 shadow-sm bg-card/80">
                      <CardContent className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-medium text-muted-foreground mb-1">START</div>
                          <div className="font-semibold text-lg">{startLabel || 'Current Location'}</div>
                        </div>
                        <div className="flex items-center gap-2 bg-muted/40 px-3 py-2 rounded-lg border border-border/50">
                          <Zap className="h-4 w-4 text-primary" />
                          <span className="font-medium font-mono">{plan.startBatteryPercent}%</span>
                          <span className="text-sm text-muted-foreground">battery</span>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Charging Stops */}
                  {plan.chargingStops.map((stop, i) => (
                    <div key={stop.sequenceNumber} className="relative group">
                      <div className="absolute -left-6 md:-left-8 mt-6 w-3 h-3 rounded-full bg-primary ring-4 ring-background z-10 group-hover:scale-125 transition-transform" />
                      <Card className="border-primary/20 shadow-md hover:border-primary/40 transition-colors overflow-hidden relative">
                        <div className="absolute top-0 left-0 w-1 h-full bg-primary" />
                        <CardContent className="p-0">
                          <div className="p-4 md:p-5 flex flex-col md:flex-row gap-6">
                            
                            {/* Left Col: Station Info */}
                            <div className="flex-1 space-y-3">
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 hover:bg-primary/10 font-mono tracking-tight">
                                    Stop {i + 1}
                                  </Badge>
                                  <span className="text-sm text-muted-foreground font-mono">
                                    {stop.distanceFromStartKm.toFixed(0)} km
                                  </span>
                                </div>
                                <h4 className="font-bold text-lg leading-tight text-foreground">{stop.stationName}</h4>
                                <p className="text-sm text-muted-foreground mt-0.5 flex items-start gap-1.5">
                                  <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                  {stop.address}
                                </p>
                              </div>
                              
                              <div className="flex flex-wrap gap-2 pt-2">
                                <Badge variant="secondary" className="font-normal bg-secondary/50">
                                  {stop.powerKw} kW max
                                </Badge>
                                <Badge variant="secondary" className="font-normal bg-secondary/50">
                                  {stop.numberOfConnectors} connectors
                                </Badge>
                                <Badge 
                                  variant={stop.operationalStatus.toLowerCase() === 'available' ? 'default' : 'secondary'}
                                  className={stop.operationalStatus.toLowerCase() === 'available' ? 'bg-green-500/10 text-green-600 border-green-500/20 hover:bg-green-500/20' : ''}
                                >
                                  {stop.operationalStatus}
                                </Badge>
                              </div>
                            </div>

                            {/* Right Col: Charging Info */}
                            <div className="md:w-56 shrink-0 bg-muted/30 rounded-xl p-4 border border-border/50 flex flex-col justify-center">
                              <div className="flex items-center gap-2 mb-3 text-primary font-semibold">
                                <Clock className="h-5 w-5" />
                                <span>Charge {stop.chargeDurationMinutes} mins</span>
                              </div>
                              
                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span className="text-muted-foreground">Arrive</span>
                                  <span className="font-mono font-medium">{stop.arrivalBatteryPercent}%</span>
                                </div>
                                <div className="w-full bg-background rounded-full h-2 border border-border">
                                  <div className="bg-muted-foreground/30 h-full rounded-full" style={{ width: `${stop.arrivalBatteryPercent}%` }} />
                                </div>
                                
                                <div className="flex justify-between text-sm pt-1">
                                  <span className="text-muted-foreground">Depart</span>
                                  <span className="font-mono font-medium text-primary">{stop.departBatteryPercent}%</span>
                                </div>
                                <div className="w-full bg-background rounded-full h-2 border border-border relative">
                                  <div className="bg-muted-foreground/30 h-full rounded-full absolute left-0" style={{ width: `${stop.arrivalBatteryPercent}%` }} />
                                  <div className="bg-primary h-full rounded-r-full absolute" style={{ left: `${stop.arrivalBatteryPercent}%`, width: `${stop.departBatteryPercent - stop.arrivalBatteryPercent}%` }} />
                                </div>
                              </div>
                            </div>
                            
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  ))}

                  {/* Destination */}
                  <div className="relative">
                    <div className="absolute -left-6 md:-left-8 mt-1.5 w-3 h-3 rounded-full bg-destructive ring-4 ring-background z-10" />
                    <Card className="border-border/50 shadow-sm bg-card/80">
                      <CardContent className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-medium text-muted-foreground mb-1">DESTINATION</div>
                          <div className="font-semibold text-lg">{destLoc?.label}</div>
                        </div>
                        <div className="flex items-center gap-2 bg-muted/40 px-3 py-2 rounded-lg border border-border/50">
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                          <span className="font-medium font-mono">{plan.arrivalBatteryPercent}%</span>
                          <span className="text-sm text-muted-foreground">remaining</span>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
