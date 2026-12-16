import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Account } from "@shared/schema";
import type { EditAccountData } from "./use-expenses-data";

interface Props {
    account: Account | null;
    data: EditAccountData;
    onDataChange: (updater: (prev: EditAccountData) => EditAccountData) => void;
    onClose: () => void;
    onSave: () => void;
    isPending: boolean;
}

export function EditAccountDialog({ account, data, onDataChange, onClose, onSave, isPending }: Props) {
    return (
        <Dialog open={!!account} onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Edit Account</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Account Name</label>
                        <Input
                            value={data.name}
                            onChange={(e) => onDataChange(prev => ({ ...prev, name: e.target.value }))}
                            placeholder="Account name"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Type</label>
                        <Select
                            value={data.type}
                            onValueChange={(value) => onDataChange(prev => ({ ...prev, type: value }))}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Financial Statement">Bank Account (Financial Statement)</SelectItem>
                                <SelectItem value="Mobile">Mobile Banking (bKash/Nagad)</SelectItem>
                                <SelectItem value="Cash">Cash in Hand</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium">Balance</label>
                        <Input
                            type="number"
                            value={data.balance}
                            onChange={(e) => onDataChange(prev => ({ ...prev, balance: e.target.value }))}
                            placeholder="Current balance"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button onClick={onSave} disabled={isPending}>
                        {isPending ? "Saving..." : "Save Changes"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
