import sendEmail from "../config/nodemailer.js";
import Employee from "../models/Employee.js";
import LeaveApplication from "../models/LeaveApplication.js";


// Create leaves
// POST /api/leaves

export const createLeave = async (req, res) => {
  try {
    const session = req.session;

    // Get employee
    const employee = await Employee.findOne({
      userId: session.userId,
    });

    if (!employee) {
      return res.status(404).json({
        error: "Employee not found",
      });
    }

    if (employee.isDeleted) {
      return res.status(403).json({
        error: "Your account is deactivated. You cannot apply for leave",
      });
    }

    const { type, startDate, endDate, reason } = req.body;

    if (!type || !startDate || !endDate || !reason) {
      return res.status(400).json({
        error: "Missing fields",
      });
    }

    // Date validation
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (new Date(startDate) <= today || new Date(endDate) <= today) {
      return res.status(400).json({
        error: "Leave dates must be in the future",
      });
    }

    if (new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({
        error: "End date cannot be before start date",
      });
    }

    // Create leave
    const leave = await LeaveApplication.create({
      employeeId: employee._id,
      type,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason,
      status: "PENDING",
    });

    //  Get Admin
    const admin = await Employee.findOne({ role: "ADMIN" });

    //  Send Email to Admin
    if (admin) {
      await sendEmail({
        to: admin.email,
        subject: "New Leave Application 📩",
        body: `
          <div style="max-width:600px;font-family:Arial,sans-serif;">
            <h2>New Leave Request</h2>
            <p>
              <strong>${employee.firstName} ${employee.lastName}</strong> 
              has applied for leave.
            </p>

            <table style="width:100%;border-collapse:collapse;margin-top:10px;">
              <tr>
                <td><strong>Leave Type</strong></td>
                <td>${type}</td>
              </tr>
              <tr>
                <td><strong>From</strong></td>
                <td>${new Date(startDate).toLocaleDateString()}</td>
              </tr>
              <tr>
                <td><strong>To</strong></td>
                <td>${new Date(endDate).toLocaleDateString()}</td>
              </tr>
              <tr>
                <td><strong>Reason</strong></td>
                <td>${reason}</td>
              </tr>
            </table>

            <p style="margin-top:15px;">
              Please review this request in the admin panel.
            </p>

            <br/>
            <p>Regards,</p>
            <strong>QuickEMS</strong>
          </div>
        `,
      });
    }

    return res.json({
      success: true,
      data: leave,
    });
  } catch (error) {
    console.error("Create Leave Error:", error);
    return res.status(500).json({
      error: "Failed",
    });
  }
};





// Get leaves
// GET /api/leaves

export const getLeaves = async (req, res) => {
    try {
        const session = req.session;
        const isAdmin = session.role === "ADMIN";
        if (isAdmin) {
            const status = req.query.status;
            const where = status ? { status } : {};
            const leaves = await LeaveApplication.find(where).populate("employeeId").sort({ createdAt: -1 })

            const data = leaves.map((l) => {
                const obj = l.toObject();
                return {
                    ...obj,
                    id: obj._id.toString(),
                    employee: obj.employeeId,
                    employeeId: obj.employeeId?._id?.toString(),
                }
            })
            return res.json({data})
        } else {
            const employee = await Employee.findOne({
                userId: session.userId,
            }).lean();

            if (!employee) {
                return res.status(404).json({
                    error: "Not found"
                });
            }

            const leaves = await LeaveApplication.find({
                employeeId: employee._id
            }).sort({ createdAt: -1 });

            return res.json({
                data: leaves,
                employee: {...employee, id: employee._id.toString()}
            })
        }

    } catch (error) {
       return res.status(500).json({
          error: "Failed",
       }); 
    }
};




// Update leave status
// PATCH /api/leaves/:id

export const updateLeaveStatus = async (req, res) => {

    try {
        const { status } = req.body;

        if (!["APPROVED", "REJECTED", "PENDING"].includes(status)) {
            return res.status(400).json({
                error: "Invalid status"
            });
        }

        const leave = await LeaveApplication.findByIdAndUpdate(
            req.params.id,
            { status },
            { returnDocument: "after" }
        );

        if (!leave) {
            return res.status(404).json({ error: "Leave application not found" });
        }

        // Fetch the employee to get email & name
        const employee = await Employee.findById(leave.employeeId);

        if (employee && (status === "APPROVED" || status === "REJECTED")) {
            const isApproved = status === "APPROVED";

            await sendEmail({
                to: employee.email,
                subject: isApproved
                    ? "Leave Application Approved ✅"
                    : "Leave Application Rejected ❌",
                body: `<div style="max-width: 600px; font-family: Arial, sans-serif;">
                    <h2>Hi ${employee.firstName}, 👋</h2>
                    <p style="font-size: 16px;">
                        Your leave application has been 
                        <strong style="color: ${isApproved ? "#28a745" : "#dc3545"}">
                            ${isApproved ? "APPROVED" : "REJECTED"}
                        </strong>.
                    </p>
                    <table style="font-size: 15px; border-collapse: collapse; width: 100%; margin: 12px 0;">
                        <tr>
                            <td style="padding: 6px 12px; font-weight: bold;">Leave Type</td>
                            <td style="padding: 6px 12px;">${leave.type}</td>
                        </tr>
                        <tr style="background: #f8f9fa;">
                            <td style="padding: 6px 12px; font-weight: bold;">From</td>
                            <td style="padding: 6px 12px;">${new Date(leave.startDate).toLocaleDateString()}</td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 12px; font-weight: bold;">To</td>
                            <td style="padding: 6px 12px;">${new Date(leave.endDate).toLocaleDateString()}</td>
                        </tr>
                        <tr style="background: #f8f9fa;">
                            <td style="padding: 6px 12px; font-weight: bold;">Reason</td>
                            <td style="padding: 6px 12px;">${leave.reason}</td>
                        </tr>
                    </table>
                    ${isApproved
                        ? `<p style="font-size: 16px;">Enjoy your time off! 🎉</p>`
                        : `<p style="font-size: 16px;">If you have questions, please contact your admin.</p>`
                    }
                    <br />
                    <p style="font-size: 16px;">Best Regards,</p>
                    <p style="font-size: 16px;"><strong>QuickEMS</strong></p>
                </div>`
            });
        }

        return res.json({
            success: true,
            data: leave
        });

    } catch (error) {
        console.error("Leave status update error:", error);
        return res.status(500).json({
            error: "Failed",
        });
    }
};
